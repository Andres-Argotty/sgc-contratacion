/**
 * ============================================================================
 *  06_RadicadoService.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Servicio de generación del NÚMERO DE PROCESO (radicado).
 *
 *  Produce un consecutivo único y persistente con el formato:
 *
 *        <prefix>-<year>-<consecutivo con ceros a la izquierda>
 *
 *  p.ej. con CONFIG.radicado.prefix = "FO", CONFIG.radicado.digits = 4 y el
 *  año 2027:  "FO-2027-0001", "FO-2027-0002", ...
 *
 *  El consecutivo vive en PropertiesService (clave CONFIG.properties.
 *  radicadoCounter) y toda la operación se protege con LockService para evitar
 *  que dos ejecuciones concurrentes obtengan el mismo número.
 *
 *  NOTA sobre el reinicio anual: el contador es GLOBAL (no se reinicia por año
 *  automáticamente). El año sólo se intercala en el formato visible. Si el área
 *  requiere reiniciar el consecutivo cada año, se añadirá esa regla aquí sin
 *  afectar al resto de capas.
 *
 *  API pública:
 *    · RadicadoService.generate() → string  número de proceso único.
 * ============================================================================
 */


const RadicadoService = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Genera el siguiente número de proceso (radicado) único.
   *
   * @return {string} Número de proceso con el formato prefix-year-consecutivo.
   * @throws {Error} Si no se obtiene el bloqueo dentro del tiempo configurado.
   */
  generate: function () {

    return generarRadicado_();

  }


});


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Incrementa el contador persistente de forma segura y arma el radicado.
 *
 * @return {string} Número de proceso.
 * @private
 */
function generarRadicado_() {

  // --- Bloqueo para garantizar consecutivos únicos ---
  var lock = LockService.getScriptLock();

  var obtenido = lock.tryLock(CONFIG.system.lockTimeout);

  if (!obtenido) {

    throw new Error(
      "RadicadoService: no se pudo obtener el bloqueo en " +
      CONFIG.system.lockTimeout + " ms. Intente de nuevo.");

  }


  try {

    var props = PropertiesService.getScriptProperties();

    var clave = CONFIG.properties.radicadoCounter;

    // Leer el contador actual (0 si nunca se ha inicializado).
    var actual = parseInt(props.getProperty(clave), 10);

    if (isNaN(actual) || actual < 0) {

      actual = 0;

    }

    var siguiente = actual + 1;

    // Persistir el nuevo valor antes de liberar el bloqueo.
    props.setProperty(clave, String(siguiente));

    return formatearRadicado_(siguiente);


  } finally {

    lock.releaseLock();

  }

}


/**
 * Da formato al consecutivo: prefix-year-consecutivo (ceros a la izquierda).
 *
 * @param {number} consecutivo Número consecutivo.
 * @return {string} Radicado formateado.
 * @private
 */
function formatearRadicado_(consecutivo) {

  var prefijo = CONFIG.radicado.prefix;

  var digitos = CONFIG.radicado.digits;

  var anio = new Date().getFullYear();

  var numero = rellenarCeros_(consecutivo, digitos);

  return prefijo + "-" + anio + "-" + numero;

}


/**
 * Rellena un número con ceros a la izquierda hasta la longitud indicada.
 *
 * @param {number} numero   Número a formatear.
 * @param {number} longitud Longitud mínima deseada.
 * @return {string} Número con ceros a la izquierda.
 * @private
 */
function rellenarCeros_(numero, longitud) {

  var texto = String(numero);

  while (texto.length < longitud) {

    texto = "0" + texto;

  }

  return texto;

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Genera dos radicados consecutivos y verifica que sean distintos.
 *
 * ADVERTENCIA: incrementa realmente el contador persistente.
 */
function testRadicadoService() {

  Logger.log("=== testRadicadoService ===");

  var r1 = RadicadoService.generate();

  var r2 = RadicadoService.generate();

  Logger.log("Radicado 1: " + r1);

  Logger.log("Radicado 2: " + r2);

  Logger.log("¿Distintos?: " + (r1 !== r2 ? "SÍ (OK)" : "NO (ERROR)"));

  Logger.log("=== fin testRadicadoService ===");

}
