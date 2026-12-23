/**
 * ============================================================================
 *  11_SheetSetupService.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Servicio de CONFIGURACIÓN de la hoja de seguimiento (entidad "solicitud").
 *
 *  Prepara la hoja CONFIG.sheets.seguimiento para operar:
 *    (1) la crea si no existe;
 *    (2) escribe los encabezados (getSchemaHeaders) si la fila 1 está vacía;
 *    (3) aplica lista desplegable a ESTADO (ENUM.Estado), TIPO ORDEN
 *        CONTRACTUAL (ENUM.TipoOrdenContractual), TIPO DOCUMENTO
 *        (CONFIG.listas.tiposDocumento) y TIPO DE EMPRESA
 *        (CONFIG.listas.tiposEmpresa) en todo el rango de datos;
 *    (4) aplica requireCheckbox a TODOS los campos BOOLEAN (checks de hito),
 *        detectados dinámicamente por type === BOOLEAN;
 *    (5) oculta la columna del campo "id";
 *    (6) congela la fila 1 (encabezados).
 *
 *  API pública:
 *    · SheetSetupService.setupSeguimiento() → { hoja, columnas, filas }
 *
 *  Puente público para menús / ejecución manual:
 *    · setupSeguimiento()
 * ============================================================================
 */


// Número de filas de datos a las que se extiende la validación al preparar la
// hoja (por encima del encabezado). Suficiente para la operación del área.
const SETUP_FILAS_VALIDACION = 1000;


const SheetSetupService = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Configura la hoja de seguimiento (entidad "solicitud").
   *
   * @return {{hoja: string, columnas: number, filas: number}}
   */
  setupSeguimiento: function () {

    return setupSolicitudSheet_();

  }


});


// ============================================================================
//  PUENTE PÚBLICO (para menús / ejecución manual desde el editor)
// ============================================================================


/**
 * Puente público para configurar la hoja de seguimiento.
 *
 * @return {{hoja: string, columnas: number, filas: number}}
 */
function setupSeguimiento() {

  return SheetSetupService.setupSeguimiento();

}


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Lógica principal de preparación de la hoja de seguimiento.
 *
 * @return {{hoja: string, columnas: number, filas: number}}
 * @private
 */
function setupSolicitudSheet_() {

  var entidad = "solicitud";

  var libro = SpreadsheetApp.getActiveSpreadsheet();

  var nombreHoja = getSchema(entidad).sheet;

  var hoja = libro.getSheetByName(nombreHoja);

  if (!hoja) {

    hoja = libro.insertSheet(nombreHoja);

  }


  var headers = getSchemaHeaders(entidad);

  var totalCol = headers.length;


  // --- (2) Encabezados (sólo si la fila 1 está vacía) ---
  var filaEncabezadoVacia = hoja.getRange(1, 1).getValue() === "" ||
    hoja.getRange(1, 1).getValue() === null;

  if (filaEncabezadoVacia) {

    hoja.getRange(1, 1, 1, totalCol).setValues([headers]);

    hoja.getRange(1, 1, 1, totalCol)
      .setFontWeight("bold")
      .setBackground("#122C4D")
      .setFontColor("#ffffff");

  }


  // --- (3) Listas desplegables: ESTADO y TIPO ORDEN CONTRACTUAL ---
  aplicarListaColumna_(hoja, entidad, "estado", enumValores(ENUM.Estado));

  var campoOrden = getSchemaField(entidad, "tipoOrdenContractual");

  if (campoOrden && campoOrden.allowedValues && campoOrden.allowedValues.length) {

    aplicarListaColumna_(
      hoja, entidad, "tipoOrdenContractual", campoOrden.allowedValues);

  }


  // --- (3b) TIPO DOCUMENTO: lista desplegable con CONFIG.listas.tiposDocumento ---
  aplicarListaColumna_(
    hoja, entidad, "tipoDocumento", CONFIG.listas.tiposDocumento);


  // --- (3c) TIPO DE EMPRESA: lista desplegable con CONFIG.listas.tiposEmpresa ---
  aplicarListaColumna_(
    hoja, entidad, "tipoEmpresa", CONFIG.listas.tiposEmpresa);


  // --- (4) Casillas de verificación en todos los campos BOOLEAN ---
  getSchemaFields(entidad).forEach(function (field) {

    if (field.type === FIELD_TYPE.BOOLEAN) {

      aplicarCheckboxColumna_(hoja, field.index);

    }

  });


  // --- (5) Ocultar la columna del campo "id" ---
  var campoId = getSchemaField(entidad, getSchema(entidad).key);

  if (campoId) {

    hoja.hideColumns(campoId.index);

  }


  // --- (6) Congelar la fila de encabezados ---
  hoja.setFrozenRows(1);


  return {

    hoja: nombreHoja,

    columnas: totalCol,

    filas: SETUP_FILAS_VALIDACION

  };

}


/**
 * Aplica una regla de lista desplegable a toda la columna de datos de un
 * campo (desde la fila 2 hasta SETUP_FILAS_VALIDACION filas de datos).
 *
 * @param {!Sheet} hoja    Hoja de seguimiento.
 * @param {string} entidad Nombre de la entidad.
 * @param {string} campo   Nombre lógico del campo.
 * @param {!Array<string>} valores Valores permitidos.
 * @private
 */
function aplicarListaColumna_(hoja, entidad, campo, valores) {

  var def = getSchemaField(entidad, campo);

  if (!def) {

    return;   // robusto: campo inexistente → omitir sin romper.

  }

  var regla = SpreadsheetApp.newDataValidation()
    .requireValueInList(valores, true)
    .setAllowInvalid(false)
    .build();

  hoja.getRange(2, def.index, SETUP_FILAS_VALIDACION, 1)
    .setDataValidation(regla);

}


/**
 * Aplica casilla de verificación a toda la columna de datos de una columna.
 *
 * @param {!Sheet} hoja     Hoja de seguimiento.
 * @param {number} columna  Índice de columna (1-indexado).
 * @private
 */
function aplicarCheckboxColumna_(hoja, columna) {

  var regla = SpreadsheetApp.newDataValidation()
    .requireCheckbox()
    .build();

  hoja.getRange(2, columna, SETUP_FILAS_VALIDACION, 1)
    .setDataValidation(regla);

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Prepara la hoja de seguimiento y registra el resultado.
 *
 * ADVERTENCIA: crea la hoja (si no existe), escribe encabezados y aplica
 * validaciones en el libro activo.
 */
function testSetup() {

  Logger.log("=== testSetup ===");

  var r = SheetSetupService.setupSeguimiento();

  Logger.log("Hoja     : " + r.hoja);

  Logger.log("Columnas : " + r.columnas);

  Logger.log("Filas val: " + r.filas);

  Logger.log("=== fin testSetup ===");

}
