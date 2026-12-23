/**
 * ============================================================================
 *  06_RadicadoService.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Servicio de generación del NÚMERO DE PROCESO (radicado).
 *
 *  Produce un consecutivo único y persistente con el formato PARAMETRIZADO en
 *  CONFIG.radicado.template:
 *
 *        {institucion}-{anio}-{area}-{consecutivo con ceros a la izquierda}
 *
 *  p.ej. con institucion = "UNAL-BOG", area = "FO", digits = 4 y el año 2027:
 *        "UNAL-BOG-2027-FO-0001", "UNAL-BOG-2027-FO-0002", ...
 *
 *  El AÑO proviene de CONFIG.radicado.anio (vigencia FIJA, no de new Date()).
 *
 *  El consecutivo vive en PropertiesService en una propiedad POR AÑO cuyo
 *  nombre se construye con nombrePropiedadContador_(anio):
 *
 *        CONFIG.properties.radicadoCounter + "_" + CONFIG.radicado.anio
 *
 *  (p.ej. "SGC_RADICADO_COUNTER_2027"). Toda la operación se protege con
 *  LockService para evitar que dos ejecuciones concurrentes obtengan el mismo
 *  número.
 *
 *  REINICIO ANUAL AUTOMÁTICO: al cambiar CONFIG.radicado.anio a una nueva
 *  vigencia (p.ej. de 2027 a 2028), el contador se lee de una propiedad nueva
 *  ("..._2028") que aún no existe, por lo que arranca en 0 y el primer
 *  generate() de esa vigencia produce 0001. El contador del año anterior queda
 *  intacto en su propia propiedad, sin intervención manual.
 *
 *  API pública:
 *    · RadicadoService.generate()             → string  número de proceso único.
 *    · RadicadoService.reiniciarContadorAnio(anio) → void  reinicio manual
 *      (normalmente innecesario por el reinicio automático).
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

  },


  /**
   * Reinicia manualmente el contador de un año a 0 (el siguiente radicado de
   * esa vigencia será 0001).
   *
   * NOTA: normalmente NO hace falta llamarla. El reinicio por año es
   * automático: al cambiar CONFIG.radicado.anio a una vigencia nueva, su
   * propiedad de contador no existe todavía y arranca sola en 0001. Esta
   * función existe sólo para un reinicio manual explícito.
   *
   * @param {number} [anio] Año a reiniciar. Por defecto CONFIG.radicado.anio.
   * @return {void}
   */
  reiniciarContadorAnio: function (anio) {

    reiniciarContadorAnio_(anio);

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

    var anio = CONFIG.radicado.anio;

    // El contador vive en una propiedad POR AÑO. Si la propiedad del año
    // configurado no existe (primera vez en esa vigencia), arranca en 0 → el
    // primer radicado del año será 0001 (reinicio anual automático).
    var siguiente = getRadicadoCounter_(anio) + 1;

    // Persistir el nuevo valor antes de liberar el bloqueo.
    saveRadicadoCounter_(anio, siguiente);

    return formatearRadicado_(siguiente);


  } finally {

    lock.releaseLock();

  }

}


/**
 * Construye el nombre de la propiedad de PropertiesService donde vive el
 * contador del año indicado. Convención: prefijo base + "_" + año.
 *
 * @param {number} anio Año de la vigencia.
 * @return {string} Nombre de la propiedad (p.ej. "SGC_RADICADO_COUNTER_2027").
 * @private
 */
function nombrePropiedadContador_(anio) {

  return CONFIG.properties.radicadoCounter + "_" + anio;

}


/**
 * Lee el contador actual del año indicado desde PropertiesService.
 *
 * @param {number} anio Año de la vigencia.
 * @return {number} Valor actual del contador (0 si la propiedad no existe).
 * @private
 */
function getRadicadoCounter_(anio) {

  var props = PropertiesService.getScriptProperties();

  var clave = nombrePropiedadContador_(anio);

  var actual = parseInt(props.getProperty(clave), 10);

  if (isNaN(actual) || actual < 0) {

    actual = 0;

  }

  return actual;

}


/**
 * Guarda el contador del año indicado en PropertiesService.
 *
 * @param {number} anio  Año de la vigencia.
 * @param {number} valor Nuevo valor del contador.
 * @return {void}
 * @private
 */
function saveRadicadoCounter_(anio, valor) {

  var props = PropertiesService.getScriptProperties();

  props.setProperty(nombrePropiedadContador_(anio), String(valor));

}


/**
 * Reinicia a 0 el contador del año indicado (uso manual; ver nota en la API
 * pública RadicadoService.reiniciarContadorAnio).
 *
 * @param {number} [anio] Año a reiniciar. Por defecto CONFIG.radicado.anio.
 * @return {void}
 * @private
 */
function reiniciarContadorAnio_(anio) {

  var objetivo = anio || CONFIG.radicado.anio;

  saveRadicadoCounter_(objetivo, 0);

}


/**
 * Da formato al consecutivo según la plantilla CONFIG.radicado.template.
 * Reemplaza los marcadores {institucion}, {anio}, {area} y {consecutivo}.
 *
 * @param {number} consecutivo Número consecutivo.
 * @return {string} Radicado formateado (p.ej. "UNAL-BOG-2027-FO-0001").
 * @private
 */
function formatearRadicado_(consecutivo) {

  var r = CONFIG.radicado;

  var digitos = r.digits;

  // El año es FIJO/configurable (vigencia), no se deriva de new Date().
  var anio = r.anio;

  var numero = rellenarCeros_(consecutivo, digitos);

  // Respaldo si algún día la plantilla no viniera definida.
  var plantilla = r.template || "{institucion}-{anio}-{area}-{consecutivo}";

  return plantilla
    .replace("{institucion}", r.institucion)
    .replace("{anio}", String(anio))
    .replace("{area}", r.area)
    .replace("{consecutivo}", numero);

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
 * Prueba de SOLO LECTURA del radicado.
 *
 * NO incrementa ni persiste el contador: lee el contador actual del año
 * configurado (CONFIG.radicado.anio) y muestra qué radicado saldría en el
 * próximo generate(). Es seguro ejecutarla sin "gastar" el consecutivo.
 *
 * Reporta:
 *   · el año (vigencia) configurado,
 *   · el nombre de la propiedad del contador para ese año,
 *   · el contador actual almacenado,
 *   · el radicado que generaría el PRÓXIMO generate() (sin guardarlo).
 */
function testRadicado() {

  Logger.log("=== testRadicado (SOLO LECTURA) ===");

  var anio = CONFIG.radicado.anio;

  var clave = nombrePropiedadContador_(anio);

  var actual = getRadicadoCounter_(anio);

  var proximo = formatearRadicado_(actual + 1);

  Logger.log("Año (vigencia)        : " + anio);

  Logger.log("Propiedad del contador: " + clave);

  Logger.log("Contador actual       : " + actual);

  Logger.log("Próximo radicado      : " + proximo + "  (NO persistido)");

  Logger.log("NOTA: esta prueba es de SOLO LECTURA; no incrementa el contador.");

  Logger.log("=== fin testRadicado ===");

}
