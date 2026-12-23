/**
 * ============================================================================
 *  09_NotificationService.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Servicio de NOTIFICACIÓN POR CORREO.
 *
 *  Envía un correo HTML con el número de NOTIFICADOR del proceso. El estilo
 *  sigue la identidad institucional (tabla con cabecera #122C4D, escape de
 *  HTML, MailApp.sendEmail con htmlBody).
 *
 *  --------------------------------------------------------------------------
 *  DESTINATARIO (decisión confirmada por el área):
 *    El correo del notificador se envía al SOLICITANTE. El formulario sólo
 *    captura el correo del SOLICITANTE (idx 1 → campo "correo" del Schema), y
 *    ese es el destinatario acordado.
 *
 *    enviarNotificador(solicitud, datos) resuelve el destinatario, en este
 *    orden:
 *      (1) datos.destinatario si se pasa explícitamente;
 *      (2) el campo "correo" de la solicitud (el del solicitante).
 *
 *    Si en el futuro el notificador debiera ir al CONTRATISTA, habría que
 *    capturar su correo en el formulario y agregar un campo al Schema.
 *  --------------------------------------------------------------------------
 *
 *  API pública:
 *    · NotificationService.enviarNotificador(solicitud, datos)
 *        → { enviado:true, destinatario } | lanza Error si no hay destinatario.
 *    · NotificationService.enviarConfirmacionRadicacion(solicitud, opciones)
 *        → { enviado:true, destinatario } | lanza Error si no hay destinatario.
 *        Correo de ACUSE DE RECIBO al SOLICITANTE al radicar. Opcionalmente
 *        muestra el recuadro de aviso "fuera de horario" (opciones.fueraDeHorario).
 * ============================================================================
 */


const NotificationService = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Envía el correo HTML con el número de notificador del proceso.
   *
   * @param {!Object} solicitud Modelo "solicitud" (debe traer numeroProceso,
   *     contratista, notificador y, opcionalmente, correo).
   * @param {Object=} datos Opcionales:
   *     · {string} destinatario      Correo destino (prioridad sobre el de la
   *                                   solicitud).
   *     · {(Date|string)} fechaNotificacion Fecha a mostrar en el correo.
   * @return {{enviado: boolean, destinatario: string}}
   * @throws {Error} Si no se resuelve un destinatario de correo.
   */
  enviarNotificador: function (solicitud, datos) {

    return enviarCorreoNotificador_(solicitud, datos || {});

  },


  /**
   * Envía el correo de ACUSE DE RECIBO (confirmación de radicación) al
   * SOLICITANTE, al registrar la solicitud. Opcionalmente incluye un recuadro
   * amarillo de aviso cuando la solicitud entró fuera del horario de atención.
   *
   * @param {!Object} solicitud Modelo "solicitud" (numeroProceso, solicitante,
   *     contratista, dependencia, areas, fechaRadicado y, opcionalmente, correo).
   * @param {Object=} opciones Opcionales:
   *     · {string}  destinatario   Correo destino (prioridad sobre el de la
   *                                 solicitud).
   *     · {boolean} fueraDeHorario Si true, muestra el recuadro de aviso.
   * @return {{enviado: boolean, destinatario: string}}
   * @throws {Error} Si no se resuelve un destinatario de correo.
   */
  enviarConfirmacionRadicacion: function (solicitud, opciones) {

    return enviarCorreoConfirmacion_(solicitud, opciones || {});

  }


});


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Resuelve el destinatario, arma el HTML y envía el correo.
 *
 * @param {!Object} solicitud Modelo "solicitud".
 * @param {!Object} datos     Opciones (destinatario, fechaNotificacion).
 * @return {{enviado: boolean, destinatario: string}}
 * @private
 */
function enviarCorreoNotificador_(solicitud, datos) {

  solicitud = solicitud || {};

  // --- Resolver destinatario: va al SOLICITANTE (decisión del área) ---
  var destinatario = limpiarCorreo_(datos.destinatario) ||
    limpiarCorreo_(solicitud.correo);

  if (!destinatario) {

    throw new Error(
      "NotificationService: no hay correo de destino. El formulario sólo " +
      "captura el correo del solicitante; si está vacío, no se puede enviar. " +
      "Pase 'destinatario' explícito o complete el correo de la solicitud.");

  }


  var numeroProceso = solicitud.numeroProceso || "";

  var contratista = solicitud.contratista || "";

  var notificador = solicitud.notificador || "";

  var fecha = (datos.fechaNotificacion === undefined || datos.fechaNotificacion === null)
    ? new Date()
    : datos.fechaNotificacion;

  var fechaTexto = formatearFechaCorreo_(fecha);

  var asunto = CONFIG.notifications.subject +
    (numeroProceso ? " — " + numeroProceso : "");

  var htmlBody = construirHtmlNotificador_({
    numeroProceso: numeroProceso,
    notificador: notificador,
    contratista: contratista,
    fechaTexto: fechaTexto
  });


  // --- Opciones de envío ---
  var opciones = {
    name: CONFIG.notifications.senderName,
    htmlBody: htmlBody
  };

  var bcc = limpiarCorreo_(CONFIG.notifications.bcc);

  if (bcc) {

    opciones.bcc = bcc;

  }


  MailApp.sendEmail(destinatario, asunto, cuerpoTextoPlano_({
    numeroProceso: numeroProceso,
    notificador: notificador,
    contratista: contratista,
    fechaTexto: fechaTexto
  }), opciones);


  return { enviado: true, destinatario: destinatario };

}


/**
 * Resuelve el destinatario, arma el HTML del acuse de recibo y lo envía.
 *
 * @param {!Object} solicitud Modelo "solicitud".
 * @param {!Object} opciones  Opciones (destinatario, fueraDeHorario).
 * @return {{enviado: boolean, destinatario: string}}
 * @private
 */
function enviarCorreoConfirmacion_(solicitud, opciones) {

  solicitud = solicitud || {};

  // --- Resolver destinatario: va al SOLICITANTE (campo "correo") ---
  var destinatario = limpiarCorreo_(opciones.destinatario) ||
    limpiarCorreo_(solicitud.correo);

  if (!destinatario) {

    throw new Error(
      "NotificationService: no hay correo de destino para la confirmación de " +
      "radicación. El formulario sólo captura el correo del solicitante; si " +
      "está vacío, no se puede enviar. Pase 'destinatario' explícito o " +
      "complete el correo de la solicitud.");

  }


  // --- Datos a mostrar (el solicitante puede venir vacío → respaldo genérico) ---
  var numeroProceso = solicitud.numeroProceso || "";

  var solicitante = solicitud.solicitante || solicitud.nombre || "Solicitante";

  var contratista = solicitud.contratista || "";

  var dependencia = solicitud.dependencia || "";

  var areas = solicitud.areas || "";

  var fechaTexto = formatearFechaCorreo_(solicitud.fechaRadicado);

  var fueraDeHorario = (opciones.fueraDeHorario === true);

  var asunto = "Acuse de recibo de solicitud de contratación" +
    (numeroProceso ? " — " + numeroProceso : "");

  var datos = {
    numeroProceso: numeroProceso,
    solicitante: solicitante,
    contratista: contratista,
    dependencia: dependencia,
    areas: areas,
    fechaTexto: fechaTexto,
    fueraDeHorario: fueraDeHorario
  };


  // --- Opciones de envío ---
  var opcionesEnvio = {
    name: CONFIG.notifications.senderName,
    htmlBody: construirHtmlConfirmacion_(datos)
  };

  var bcc = limpiarCorreo_(CONFIG.notifications.bcc);

  if (bcc) {

    opcionesEnvio.bcc = bcc;

  }


  MailApp.sendEmail(
    destinatario, asunto, cuerpoTextoConfirmacion_(datos), opcionesEnvio);


  return { enviado: true, destinatario: destinatario };

}


/**
 * Construye el cuerpo HTML institucional del correo de acuse de recibo.
 *
 * @param {!Object} d Datos normalizados (numeroProceso, solicitante,
 *     contratista, dependencia, areas, fechaTexto, fueraDeHorario).
 * @return {string} HTML.
 * @private
 */
function construirHtmlConfirmacion_(d) {

  var azul = "#122C4D";

  var azulClaro = "#2678BF";

  var gris = "#4D4D4D";

  // Filas de la tabla. El contratista sólo se muestra si no está vacío.
  var filas =
    filaTabla_("Número de proceso", d.numeroProceso) +
    filaTabla_("Solicitante", d.solicitante) +
    (d.contratista ? filaTabla_("Contratista / proveedor", d.contratista) : "") +
    (d.dependencia ? filaTabla_("Dependencia", d.dependencia) : "") +
    (d.areas ? filaTabla_("Área(s)", d.areas) : "") +
    filaTabla_("Fecha de radicación", d.fechaTexto);

  return "" +
    "<div style=\"font-family: Arial, Helvetica, sans-serif; color: " + gris +
    "; max-width: 640px; margin: 0 auto;\">" +

      "<div style=\"background: " + azul + "; color: #ffffff; padding: 18px 24px;\">" +
        "<h2 style=\"margin: 0; font-size: 18px;\">" +
          escapeHtml_(CONFIG.app.organization) +
        "</h2>" +
        "<p style=\"margin: 4px 0 0; font-size: 13px; color: #cfe0f2;\">" +
          "Acuse de recibo de solicitud de contratación" +
        "</p>" +
      "</div>" +

      "<div style=\"padding: 24px; border: 1px solid #e3e3e3; border-top: none;\">" +

        "<p style=\"margin: 0 0 16px;\">Cordial saludo" +
          (d.solicitante ? ", " + escapeHtml_(d.solicitante) : "") + ",</p>" +

        "<p style=\"margin: 0 0 16px;\">" +
          "Confirmamos la recepción de su solicitud de contratación. A " +
          "continuación el detalle del radicado:" +
        "</p>" +

        bloqueAvisoHorario_(d.fueraDeHorario) +

        "<table style=\"border-collapse: collapse; width: 100%; font-size: 14px;\">" +
          "<thead>" +
            "<tr>" +
              "<th style=\"background: " + azulClaro + "; color: #ffffff; " +
                "text-align: left; padding: 10px 12px;\">Campo</th>" +
              "<th style=\"background: " + azulClaro + "; color: #ffffff; " +
                "text-align: left; padding: 10px 12px;\">Valor</th>" +
            "</tr>" +
          "</thead>" +
          "<tbody>" + filas + "</tbody>" +
        "</table>" +

        "<p style=\"margin: 20px 0 0; font-size: 12px; color: #888;\">" +
          "Este es un mensaje automático del " + escapeHtml_(CONFIG.app.name) +
          ". Por favor no responda a este correo." +
        "</p>" +

      "</div>" +

    "</div>";

}


/**
 * Construye el recuadro de aviso "fuera de horario" (amarillo) si procede.
 *
 * @param {boolean} fueraDeHorario ¿Mostrar el recuadro?
 * @return {string} Fragmento HTML (vacío si no aplica).
 * @private
 */
function bloqueAvisoHorario_(fueraDeHorario) {

  if (!fueraDeHorario) {

    return "";

  }

  return "" +
    "<div style=\"background-color: #FFF3CD; border: 2px solid #E0A800; " +
      "border-left: 8px solid #D99A00; border-radius: 6px; padding: 16px 20px; " +
      "margin: 0 0 20px; color: #664D03; line-height: 1.6;\">" +

      "<div style=\"font-size: 15px; font-weight: bold; text-transform: " +
        "uppercase; margin-bottom: 8px;\">" +
        "IMPORTANTE: SOLICITUD RECIBIDA FUERA DEL HORARIO DE ATENCIÓN" +
      "</div>" +

      "<div style=\"font-size: 14px;\">" +
        "El horario de atención del Área de Contratación es de " +
        "<strong>lunes a viernes, de 8:00 a. m. a 4:00 p. m.</strong> " +
        "Debido a que su solicitud fue registrada después del horario " +
        "establecido, su trámite será atendido el siguiente día hábil, dentro " +
        "del horario institucional de atención." +
      "</div>" +

    "</div>";

}


/**
 * Cuerpo en texto plano del acuse de recibo (respaldo sin HTML).
 *
 * @param {!Object} d Datos normalizados.
 * @return {string}
 * @private
 */
function cuerpoTextoConfirmacion_(d) {

  var aviso = d.fueraDeHorario
    ? ("IMPORTANTE: SOLICITUD RECIBIDA FUERA DEL HORARIO DE ATENCIÓN\n\n" +
       "El horario de atención del Área de Contratación es de lunes a viernes, " +
       "de 8:00 a. m. a 4:00 p. m. Debido a que su solicitud fue registrada " +
       "después del horario establecido, su trámite será atendido el siguiente " +
       "día hábil, dentro del horario institucional de atención.\n\n")
    : "";

  return "" +
    "Cordial saludo" + (d.solicitante ? ", " + d.solicitante : "") + ",\n\n" +
    "Confirmamos la recepción de su solicitud de contratación.\n\n" +
    aviso +
    "Número de proceso   : " + d.numeroProceso + "\n" +
    "Solicitante         : " + d.solicitante + "\n" +
    (d.contratista ? "Contratista         : " + d.contratista + "\n" : "") +
    (d.dependencia ? "Dependencia         : " + d.dependencia + "\n" : "") +
    (d.areas ? "Área(s)             : " + d.areas + "\n" : "") +
    "Fecha de radicación : " + d.fechaTexto + "\n\n" +
    "Este es un mensaje automático del " + CONFIG.app.name + ".";

}


/**
 * Construye el cuerpo HTML institucional del correo.
 *
 * @param {!Object} d Datos ya normalizados (numeroProceso, notificador,
 *     contratista, fechaTexto).
 * @return {string} HTML.
 * @private
 */
function construirHtmlNotificador_(d) {

  var azul = "#122C4D";

  var azulClaro = "#2678BF";

  var gris = "#4D4D4D";

  var filas =
    filaTabla_("Número de proceso", d.numeroProceso) +
    filaTabla_("Número de notificador", d.notificador) +
    filaTabla_("Contratista / beneficiario", d.contratista) +
    filaTabla_("Fecha de notificación", d.fechaTexto);

  return "" +
    "<div style=\"font-family: Arial, Helvetica, sans-serif; color: " + gris +
    "; max-width: 640px; margin: 0 auto;\">" +

      "<div style=\"background: " + azul + "; color: #ffffff; padding: 18px 24px;\">" +
        "<h2 style=\"margin: 0; font-size: 18px;\">" +
          escapeHtml_(CONFIG.app.organization) +
        "</h2>" +
        "<p style=\"margin: 4px 0 0; font-size: 13px; color: #cfe0f2;\">" +
          escapeHtml_(CONFIG.notifications.subject) +
        "</p>" +
      "</div>" +

      "<div style=\"padding: 24px; border: 1px solid #e3e3e3; border-top: none;\">" +

        "<p style=\"margin: 0 0 16px;\">Cordial saludo,</p>" +

        "<p style=\"margin: 0 0 16px;\">" +
          "Su proceso de contratación ha sido notificado. A continuación el " +
          "detalle con el número de notificador asignado:" +
        "</p>" +

        "<table style=\"border-collapse: collapse; width: 100%; font-size: 14px;\">" +
          "<thead>" +
            "<tr>" +
              "<th style=\"background: " + azulClaro + "; color: #ffffff; " +
                "text-align: left; padding: 10px 12px;\">Campo</th>" +
              "<th style=\"background: " + azulClaro + "; color: #ffffff; " +
                "text-align: left; padding: 10px 12px;\">Valor</th>" +
            "</tr>" +
          "</thead>" +
          "<tbody>" + filas + "</tbody>" +
        "</table>" +

        "<p style=\"margin: 20px 0 0; font-size: 12px; color: #888;\">" +
          "Este es un mensaje automático del " + escapeHtml_(CONFIG.app.name) +
          ". Por favor no responda a este correo." +
        "</p>" +

      "</div>" +

    "</div>";

}


/**
 * Arma una fila de la tabla HTML (etiqueta + valor), con escape.
 *
 * @param {string} etiqueta Nombre del campo.
 * @param {string} valor    Valor del campo.
 * @return {string} Fragmento <tr>.
 * @private
 */
function filaTabla_(etiqueta, valor) {

  return "<tr>" +
    "<td style=\"padding: 10px 12px; border-bottom: 1px solid #e3e3e3; " +
      "font-weight: bold; width: 40%;\">" + escapeHtml_(etiqueta) + "</td>" +
    "<td style=\"padding: 10px 12px; border-bottom: 1px solid #e3e3e3;\">" +
      escapeHtml_(valor) + "</td>" +
    "</tr>";

}


/**
 * Cuerpo en texto plano (respaldo para clientes sin HTML).
 *
 * @param {!Object} d Datos normalizados.
 * @return {string}
 * @private
 */
function cuerpoTextoPlano_(d) {

  return "" +
    "Cordial saludo,\n\n" +
    "Su proceso de contratación ha sido notificado.\n\n" +
    "Número de proceso    : " + d.numeroProceso + "\n" +
    "Número de notificador: " + d.notificador + "\n" +
    "Contratista          : " + d.contratista + "\n" +
    "Fecha de notificación: " + d.fechaTexto + "\n\n" +
    "Este es un mensaje automático del " + CONFIG.app.name + ".";

}


/**
 * Formatea una fecha para el correo (dd/MM/yyyy) en la zona del sistema.
 *
 * @param {(Date|string)} fecha Fecha a formatear.
 * @return {string}
 * @private
 */
function formatearFechaCorreo_(fecha) {

  var d = (fecha instanceof Date) ? fecha : new Date(fecha);

  if (isNaN(d.getTime())) {

    return String(fecha);

  }

  return Utilities.formatDate(d, CONFIG.system.timezone, "dd/MM/yyyy");

}


/**
 * Normaliza un correo: a cadena recortada; "" si vacío/no válido básico.
 *
 * @param {*} valor Correo crudo.
 * @return {string}
 * @private
 */
function limpiarCorreo_(valor) {

  if (valor === null || valor === undefined) {

    return "";

  }

  var t = String(valor).trim();

  return t;

}


/**
 * Escapa caracteres peligrosos para HTML (servidor).
 *
 * @param {*} valor Texto crudo.
 * @return {string} Texto escapado.
 * @private
 */
function escapeHtml_(valor) {

  if (valor === null || valor === undefined) {

    return "";

  }

  return String(valor)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Prueba manual del envío (ADVERTENCIA: envía un correo real al destinatario
 * indicado). Ajuste el destinatario antes de ejecutar.
 */
function testNotificationService() {

  Logger.log("=== testNotificationService ===");

  try {

    var r = NotificationService.enviarNotificador(
      {
        numeroProceso: "UNAL-BOG-2027-FO-0001",
        contratista: "Proveedora S.A.S.",
        notificador: "N-0001",
        correo: Session.getActiveUser().getEmail()
      },
      { fechaNotificacion: new Date() });

    Logger.log("Enviado a: " + r.destinatario);

  } catch (e) {

    Logger.log("Error: " + e.message);

  }

  Logger.log("=== fin testNotificationService ===");

}


/**
 * Prueba manual del acuse de recibo (ADVERTENCIA: envía un correo real al
 * usuario activo). Prueba la variante CON y SIN aviso de fuera de horario.
 */
function testConfirmacionRadicacion() {

  Logger.log("=== testConfirmacionRadicacion ===");

  var base = {
    numeroProceso: "UNAL-BOG-2027-FO-0001",
    solicitante: "Ana Gómez",
    contratista: "Proveedora S.A.S.",
    dependencia: "Posgrados",
    areas: "Contratación",
    fechaRadicado: new Date(),
    correo: Session.getActiveUser().getEmail()
  };

  try {

    var r1 = NotificationService.enviarConfirmacionRadicacion(
      base, { fueraDeHorario: false });

    Logger.log("Enviado (dentro de horario) a: " + r1.destinatario);

    var r2 = NotificationService.enviarConfirmacionRadicacion(
      base, { fueraDeHorario: true });

    Logger.log("Enviado (fuera de horario) a: " + r2.destinatario);

  } catch (e) {

    Logger.log("Error: " + e.message);

  }

  Logger.log("=== fin testConfirmacionRadicacion ===");

}
