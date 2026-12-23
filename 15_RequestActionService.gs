/**
 * ============================================================================
 *  15_RequestActionService.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Servicio de ACCIONES sobre la solicitud (acción: NOTIFICAR).
 *
 *  Orquesta el acto de notificar un proceso:
 *    1. Busca la solicitud por NÚMERO DE PROCESO (radicado).
 *    2. Valida que exista y que NO esté ya Finalizada.
 *    3. Genera el número de notificador en el libro externo
 *       (NotificadorService.generarNotificador con fecha/contratista/solicitante).
 *    4. Escribe en la hoja de seguimiento, en la fila de la solicitud:
 *         · NOTIFICADOR     = número traído del archivo externo;
 *         · FECHA NOTIFICACIÓN = fecha actual;
 *         · CHECK NOTIFICACIÓN = true;
 *         · ESTADO          = Finalizada.
 *    5. Envía el correo con el notificador (NotificationService).
 *    6. Devuelve un resultado estructurado.
 *
 *  También expone getSolicitudesParaNotificar() para poblar el sidebar.
 *
 *  Puentes públicos (invocables desde el HTML con google.script.run):
 *    · notificar(radicado)
 *    · getSolicitudesParaNotificar()
 * ============================================================================
 */


const RequestActionService = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Notifica un proceso identificado por su número de proceso (radicado).
   *
   * @param {string} radicado Número de proceso.
   * @return {{success: boolean, radicado: string, notificador: (string|undefined),
   *     message: string}}
   */
  notificar: function (radicado) {

    return notificarSolicitud_(radicado);

  },


  /**
   * Lista de solicitudes para poblar el sidebar de notificación.
   *
   * @return {!Array<{radicado: string, contratista: string, estado: string,
   *     notificador: string}>}
   */
  getSolicitudesParaNotificar: function () {

    return listarSolicitudesParaNotificar_();

  }


});


// ============================================================================
//  PUENTES PÚBLICOS (para el HTML / google.script.run)
// ============================================================================


/**
 * Puente público: notifica un proceso por su radicado.
 *
 * @param {string} radicado Número de proceso.
 * @return {!Object} Resultado de la acción.
 */
function notificar(radicado) {

  return RequestActionService.notificar(radicado);

}


/**
 * Puente público: lista de solicitudes para el sidebar.
 *
 * @return {!Array<Object>}
 */
function getSolicitudesParaNotificar() {

  return RequestActionService.getSolicitudesParaNotificar();

}


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Lógica principal de la acción Notificar.
 *
 * @param {string} radicado Número de proceso.
 * @return {!Object} Resultado estructurado.
 * @private
 */
function notificarSolicitud_(radicado) {

  try {

    var rad = (radicado === null || radicado === undefined)
      ? ""
      : String(radicado).trim();

    if (rad === "") {

      throw new Error("Debe indicar el número de proceso a notificar.");

    }


    var entidad = "solicitud";


    // --- Localizar la fila física en la hoja por numeroProceso ---
    var ubicacion = localizarFilaPorCampo_(entidad, "numeroProceso", rad);

    if (!ubicacion) {

      throw new Error(
        "No se encontró ninguna solicitud con el número de proceso '" +
        rad + "'.");

    }

    var fila = ubicacion.fila;

    var modelo = ubicacion.modelo;


    // --- Validar estado (no re-notificar una Finalizada) ---
    if (modelo.estado === ENUM.Estado.FINALIZADA) {

      throw new Error(
        "La solicitud '" + rad + "' ya está Finalizada; no se vuelve a notificar.");

    }


    // --- Generar el número de notificador en el libro externo ---
    var ahora = new Date();

    var resultadoNotif = NotificadorService.generarNotificador({
      fecha: ahora,
      contratista: modelo.contratista || "",
      solicitante: modelo.solicitante || ""
    });

    var notificador = resultadoNotif.notificador;


    // --- Escribir en la hoja de seguimiento, fila de la solicitud ---
    var hoja = SpreadsheetApp.getActiveSpreadsheet()
      .getSheetByName(getSchema(entidad).sheet);

    escribirCampoEnFila_(hoja, entidad, fila, "notificador", notificador);

    escribirCampoEnFila_(hoja, entidad, fila, "fechaNotificacion", ahora);

    escribirCheckEnFila_(hoja, entidad, fila, "checkNotificacion", true);

    escribirCampoEnFila_(hoja, entidad, fila, "estado", ENUM.Estado.FINALIZADA);


    // --- Reflejar los cambios en el modelo para el correo ---
    modelo.notificador = notificador;

    modelo.fechaNotificacion = ahora;

    modelo.checkNotificacion = true;

    modelo.estado = ENUM.Estado.FINALIZADA;


    // --- Enviar el correo con el notificador ---
    var envio = { enviado: false, destinatario: "" };

    var avisoCorreo = "";

    try {

      envio = NotificationService.enviarNotificador(modelo, {
        fechaNotificacion: ahora
      });

    } catch (errCorreo) {

      // El proceso YA quedó notificado/finalizado en la hoja. Si el correo
      // falla (p.ej. no hay correo disponible), se informa pero no se revierte.
      avisoCorreo = " (Aviso: no se pudo enviar el correo: " +
        errCorreo.message + ")";

    }


    var mensaje = "Proceso '" + rad + "' notificado. Notificador " +
      notificador + ". Estado: Finalizada.";

    if (envio.enviado) {

      mensaje += " Correo enviado a " + envio.destinatario + ".";

    }

    mensaje += avisoCorreo;


    return {

      success: true,

      radicado: rad,

      notificador: notificador,

      message: mensaje

    };


  } catch (error) {

    Logger.log("RequestActionService.notificar ERROR: " + error.message);

    return {

      success: false,

      radicado: radicado,

      message: error.message

    };

  }

}


/**
 * Lista las solicitudes existentes (con clave no vacía) para el sidebar.
 *
 * @return {!Array<Object>}
 * @private
 */
function listarSolicitudesParaNotificar_() {

  var modelos = Database.findAll("solicitud");

  return modelos.map(function (m) {

    return {

      radicado: m.numeroProceso || "",

      contratista: m.contratista || "",

      solicitante: m.solicitante || "",

      estado: m.estado || "",

      notificador: m.notificador || ""

    };

  });

}


/**
 * Localiza la fila física (1-indexada) de la primera solicitud cuyo campo
 * coincida con el valor, y devuelve también su modelo. Recorre la hoja igual
 * que Database pero conservando el número de fila.
 *
 * @param {string} entidad   Nombre de la entidad.
 * @param {string} campo     Nombre lógico del campo a comparar.
 * @param {*}      valor     Valor buscado.
 * @return {?{fila: number, modelo: !Object}}
 * @private
 */
function localizarFilaPorCampo_(entidad, campo, valor) {

  var def = getSchemaField(entidad, campo);

  if (!def) {

    throw new Error(
      "RequestActionService: el campo '" + campo + "' no existe en '" +
      entidad + "'.");

  }

  var campoClave = getSchemaField(entidad, getSchema(entidad).key);

  var hoja = SpreadsheetApp.getActiveSpreadsheet()
    .getSheetByName(getSchema(entidad).sheet);

  if (!hoja) {

    throw new Error(
      "RequestActionService: no existe la hoja '" +
      getSchema(entidad).sheet + "'. Ejecute setupSeguimiento() primero.");

  }

  var ultima = hoja.getLastRow();

  if (ultima < 2) {

    return null;

  }

  var totalCol = getSchemaFields(entidad).length;

  var filas = hoja.getRange(2, 1, ultima - 1, totalCol).getValues();

  var posCampo = def.index - 1;

  var posClave = campoClave.index - 1;

  for (var i = 0; i < filas.length; i++) {

    var fila = filas[i];

    if (fila[posClave] === "" || fila[posClave] === null) {

      continue;   // fila sin clave: no usada.

    }

    if (fila[posCampo] === valor) {

      return {

        fila: i + 2,                       // offset: el arreglo empieza en la fila 2.

        modelo: Model.fromRow(entidad, fila)

      };

    }

  }

  return null;

}


/**
 * Escribe un valor en la celda correspondiente a un campo, en una fila.
 *
 * @param {!Sheet} hoja    Hoja de la entidad.
 * @param {string} entidad Nombre de la entidad.
 * @param {number} fila    Fila (1-indexado).
 * @param {string} campo   Nombre lógico del campo.
 * @param {*}      valor   Valor a escribir.
 * @private
 */
function escribirCampoEnFila_(hoja, entidad, fila, campo, valor) {

  var def = getSchemaField(entidad, campo);

  if (!def) {

    return;

  }

  hoja.getRange(fila, def.index).setValue(valor);

}


/**
 * Escribe un valor booleano en la celda de un campo BOOLEAN, asegurando que la
 * celda tenga formato de casilla de verificación.
 *
 * @param {!Sheet} hoja    Hoja de la entidad.
 * @param {string} entidad Nombre de la entidad.
 * @param {number} fila    Fila (1-indexado).
 * @param {string} campo   Nombre lógico del campo BOOLEAN.
 * @param {boolean} valor  Valor a escribir.
 * @private
 */
function escribirCheckEnFila_(hoja, entidad, fila, campo, valor) {

  var def = getSchemaField(entidad, campo);

  if (!def) {

    return;

  }

  var rango = hoja.getRange(fila, def.index);

  var regla = SpreadsheetApp.newDataValidation()
    .requireCheckbox()
    .build();

  rango.setDataValidation(regla);

  rango.setValue(valor === true);

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Lista las solicitudes disponibles para notificar.
 */
function testGetSolicitudesParaNotificar() {

  Logger.log("=== testGetSolicitudesParaNotificar ===");

  var lista = getSolicitudesParaNotificar();

  Logger.log("Total: " + lista.length);

  lista.forEach(function (s) {

    Logger.log("  " + s.radicado + " | " + s.contratista +
      " | " + s.estado + " | notif=" + s.notificador);

  });

  Logger.log("=== fin testGetSolicitudesParaNotificar ===");

}


/**
 * Notifica el primer proceso no finalizado que encuentre.
 *
 * ADVERTENCIA: escribe en la hoja, consume un notificador del libro externo y
 * envía un correo real.
 */
function testNotificarPrimero() {

  Logger.log("=== testNotificarPrimero ===");

  var lista = getSolicitudesParaNotificar();

  var objetivo = null;

  for (var i = 0; i < lista.length; i++) {

    if (lista[i].estado !== ENUM.Estado.FINALIZADA && lista[i].radicado) {

      objetivo = lista[i];

      break;

    }

  }

  if (!objetivo) {

    Logger.log("No hay solicitudes pendientes de notificar.");

  } else {

    var r = notificar(objetivo.radicado);

    Logger.log("success : " + r.success);

    Logger.log("mensaje : " + r.message);

  }

  Logger.log("=== fin testNotificarPrimero ===");

}
