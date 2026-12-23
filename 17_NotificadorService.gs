/**
 * ============================================================================
 *  17_NotificadorService.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Servicio de generación del NÚMERO DE NOTIFICADOR.
 *
 *  El número de notificador NO lo produce este sistema directamente: lo genera
 *  por FÓRMULA un libro de Google Sheets EXTERNO (distinto a este), que ya
 *  está formulado por el área. La mecánica acordada es:
 *
 *    1. El sistema escribe en la primera fila disponible de la hoja externa:
 *         · columna B = FECHA       (fecha del día en que se notifica)
 *         · columna D = CONTRATISTA (nombre del contratista / beneficiario)
 *         · columna E = SOLICITANTE (nombre del solicitante)
 *       La columna C = CONCEPTO queda VACÍA por ahora (pendiente de definir).
 *    2. La fórmula del archivo externo produce automáticamente un número de
 *       notificador único en la columna A de ESA MISMA fila; se dispara al
 *       escribir algo en la columna B.
 *    3. El sistema fuerza el recálculo (SpreadsheetApp.flush()), lee el valor
 *       de la columna A (con reintentos si aún no ha recalculado) y lo trae de
 *       vuelta a la hoja de seguimiento.
 *
 *  Toda la operación se protege con LockService para evitar colisiones de
 *  fila entre ejecuciones concurrentes.
 *
 *  --------------------------------------------------------------------------
 *  DECISIONES CONFIRMADAS POR EL ÁREA (documentadas en el código):
 *    (1) CONFIG.notificador.sheetName = "Notificación Legalización" (nombre
 *        real de la pestaña del libro externo).
 *    (2) La columna C = CONCEPTO se deja vacía por ahora por decisión del área;
 *        NO se escribe. Si más adelante se define un concepto, se añadirá aquí.
 *  --------------------------------------------------------------------------
 * ============================================================================
 */


const NotificadorService = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Genera un número de notificador escribiendo FECHA (col B), CONTRATISTA
   * (col D) y SOLICITANTE (col E) en el libro externo y leyendo de vuelta la
   * columna A. La columna C (CONCEPTO) se deja vacía por decisión del área.
   *
   * @param {{fecha: (Date|string), contratista: string, solicitante: string}}
   *     datos Datos a escribir en el libro externo:
   *       · fecha       → columna B (fecha de la notificación)
   *       · contratista → columna D
   *       · solicitante → columna E
   * @return {{notificador: string, fila: number}} Número de notificador leído
   *     de la columna A y la fila utilizada en la hoja externa.
   * @throws {Error} Si el ID del libro externo no está configurado, si no se
   *     obtiene el bloqueo, o si la fórmula no produce valor tras los reintentos.
   */
  generarNotificador: function (datos) {

    datos = datos || {};

    var fecha = (datos.fecha === undefined || datos.fecha === null)
      ? new Date()
      : datos.fecha;

    var contratista = (datos.contratista === undefined || datos.contratista === null)
      ? ""
      : datos.contratista;

    var solicitante = (datos.solicitante === undefined || datos.solicitante === null)
      ? ""
      : datos.solicitante;

    // --- Validación de configuración ---
    var idExterno = CONFIG.notificador.spreadsheetId;

    if (!idExterno || String(idExterno).trim() === "") {

      throw new Error(
        "NotificadorService: CONFIG.notificador.spreadsheetId está vacío. " +
        "Debe completarse con el ID del libro externo de notificadores antes " +
        "de generar notificadores.");

    }


    // --- Bloqueo para evitar que dos ejecuciones tomen la misma fila ---
    var lock = LockService.getScriptLock();

    var obtenido = lock.tryLock(CONFIG.system.lockTimeout);

    if (!obtenido) {

      throw new Error(
        "NotificadorService: no se pudo obtener el bloqueo en " +
        CONFIG.system.lockTimeout + " ms. Intente de nuevo.");

    }


    try {

      // --- Abrir el libro y la hoja externos ---
      var libro = SpreadsheetApp.openById(idExterno);

      var hoja = libro.getSheetByName(CONFIG.notificador.sheetName);

      if (!hoja) {

        throw new Error(
          "NotificadorService: no existe la hoja '" +
          CONFIG.notificador.sheetName + "' en el libro externo.");

      }


      // --- Localizar la primera fila disponible (primera sin valor en B) ---
      var fila = primeraFilaDisponible_(hoja);


      // --- Escribir B (FECHA) y D/E (CONTRATISTA/SOLICITANTE) en esa fila ---
      // La columna C (CONCEPTO) se deja vacía por decisión del área (sin escribir).
      //   B = 2 (FECHA)
      //   D = 4 (CONTRATISTA)
      //   E = 5 (SOLICITANTE)
      // La fórmula de la columna A se dispara al escribir en la columna B.
      hoja.getRange(fila, 2).setValue(fecha);               // B

      hoja.getRange(fila, 4, 1, 2).setValues([[contratista, solicitante]]);  // D, E


      // --- Forzar recálculo de la fórmula del libro externo ---
      SpreadsheetApp.flush();


      // --- Leer la columna A (1) con reintentos si aún viene vacía ---
      var notificador = leerConReintentos_(hoja, fila);

      if (notificador === "" || notificador === null) {

        throw new Error(
          "NotificadorService: la columna A no produjo un notificador en la " +
          "fila " + fila + " tras " + CONFIG.limits.notificadorReintentos +
          " reintentos. Verifique la fórmula del libro externo.");

      }


      return { notificador: String(notificador), fila: fila };


    } finally {

      // --- Liberar siempre el bloqueo ---
      lock.releaseLock();

    }

  }


});


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Encuentra la primera fila disponible de la hoja externa, entendida como la
 * primera fila (a partir de la 2, asumiendo encabezado en la fila 1) cuya
 * columna B esté vacía.
 *
 * @param {!Sheet} hoja Hoja del libro externo.
 * @return {number} Número de fila disponible (1-indexado).
 * @throws {Error} Si no hay filas disponibles dentro del límite configurado.
 * @private
 */
function primeraFilaDisponible_(hoja) {

  var ultima = hoja.getLastRow();

  // Si sólo hay encabezado (o la hoja está vacía), usar la fila 2.
  if (ultima < 2) {

    return 2;

  }

  // Leer la columna B completa de una sola vez (desde la fila 2).
  var total = ultima - 1;

  var valoresB = hoja.getRange(2, 2, total, 1).getValues();

  for (var i = 0; i < valoresB.length; i++) {

    var celda = valoresB[i][0];

    if (celda === "" || celda === null) {

      return i + 2;   // offset: el arreglo empieza en la fila 2

    }

  }

  // No hay huecos: la siguiente fila al final es la disponible.
  var siguiente = ultima + 1;

  if ((siguiente - 1) > CONFIG.limits.notificadorMaxFilas) {

    throw new Error(
      "NotificadorService: se superó el máximo de filas configurado (" +
      CONFIG.limits.notificadorMaxFilas + ") al buscar fila disponible.");

  }

  return siguiente;

}


/**
 * Lee el valor de la columna A de una fila, reintentando mientras la fórmula
 * del libro externo aún no haya producido valor.
 *
 * @param {!Sheet} hoja Hoja del libro externo.
 * @param {number} fila Fila a leer (1-indexado).
 * @return {string} Valor de la columna A (cadena, puede ser "" si nunca llegó).
 * @private
 */
function leerConReintentos_(hoja, fila) {

  var intentos = CONFIG.limits.notificadorReintentos;

  var espera = CONFIG.limits.notificadorEsperaMs;

  var valor = "";

  for (var i = 0; i < intentos; i++) {

    valor = hoja.getRange(fila, 1).getValue();

    if (valor !== "" && valor !== null) {

      return valor;

    }

    // Esperar y volver a forzar recálculo antes del siguiente intento.
    Utilities.sleep(espera);

    SpreadsheetApp.flush();

  }

  return valor;

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Prueba manual del servicio de notificador.
 *
 * ADVERTENCIA: escribe realmente en el libro externo. Sólo ejecutar una vez
 * configurado CONFIG.notificador.spreadsheetId. Si el ID está vacío, la prueba
 * falla de forma controlada con un mensaje explicativo (comportamiento
 * esperado hasta que el usuario provea el ID).
 */
function testNotificador() {

  Logger.log("=== testNotificador ===");

  try {

    var resultado = NotificadorService.generarNotificador({
      fecha: new Date(),
      contratista: "CONTRATISTA DE PRUEBA",
      solicitante: "SOLICITANTE DE PRUEBA"
    });

    Logger.log("Notificador generado: " + resultado.notificador +
      " (fila " + resultado.fila + ")");

  } catch (e) {

    // Hasta que el usuario configure el ID externo, se espera este error.
    Logger.log("Error (esperado si falta configuración): " + e.message);

  }

  Logger.log("=== fin testNotificador ===");

}
