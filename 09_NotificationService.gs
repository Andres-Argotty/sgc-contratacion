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
 *  TODO (ambigüedad pendiente de confirmar con el usuario):
 *    El formulario sólo captura el correo del SOLICITANTE (idx 1 → campo
 *    "correo" del Schema), NO el del contratista. El usuario pidió "enviar un
 *    correo con ese notificador para el contratista", pero HOY el único correo
 *    disponible en la solicitud es el del solicitante.
 *
 *    Comportamiento actual: enviarNotificador(solicitud, datos) usa como
 *    destinatario, en este orden:
 *      (1) datos.destinatario si se pasa explícitamente;
 *      (2) el campo "correo" de la solicitud (el del solicitante).
 *
 *    Si el notificador DEBE ir al contratista, falta capturar el correo del
 *    contratista en el formulario y agregar un campo al Schema. Mientras tanto,
 *    el correo llega al solicitante.
 *  --------------------------------------------------------------------------
 *
 *  API pública:
 *    · NotificationService.enviarNotificador(solicitud, datos)
 *        → { enviado:true, destinatario } | lanza Error si no hay destinatario.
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

  // --- Resolver destinatario (ver TODO de la cabecera) ---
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
