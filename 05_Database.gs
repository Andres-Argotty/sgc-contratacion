/**
 * ============================================================================
 *  05_Database.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Capa de ACCESO A DATOS (hoja de seguimiento de Google Sheets).
 *
 *  Es la ÚNICA capa que lee/escribe en la hoja. Traduce entre modelos
 *  (04_Model.gs) y filas de la hoja definida en el Schema (03_Schema.gs).
 *
 *  API pública:
 *    · Database.insert(entity, model)            → número de fila escrita.
 *    · Database.findByField(entity, field, value)→ modelo o null.
 *    · Database.findById(entity, id)             → modelo o null.
 *    · Database.findAll(entity)                  → Array<modelo>.
 *
 *  Validaciones operativas al insertar (applyOperationalValidations_):
 *    (a) lista desplegable para ESTADO (valores de ENUM.Estado);
 *    (b) lista desplegable para TIPO ORDEN CONTRACTUAL (sólo si el campo
 *        existe y declara allowedValues), TIPO DOCUMENTO
 *        (CONFIG.listas.tiposDocumento) y TIPO DE EMPRESA
 *        (CONFIG.listas.tiposEmpresa);
 *    (c) el RESPONSABLE NO se valida: es texto libre/manual (sin lista fija);
 *    (d) cada campo BOOLEAN (checks de hito) recibe formato de casilla de
 *        verificación y valor inicial false si el modelo no trae true/false.
 *
 *  Los campos checkbox se detectan DINÁMICAMENTE (type === BOOLEAN), no se
 *  codifican a mano. Si un campo referenciado no existe en el Schema, se
 *  omite sin romper.
 * ============================================================================
 */


const Database = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Inserta un modelo en la primera fila disponible de la hoja.
   *
   * @param {string} entity Nombre de la entidad.
   * @param {!Object} model Modelo a insertar.
   * @return {number} Número de fila (1-indexado) donde se escribió.
   */
  insert: function (entity, model) {

    return insertModel_(entity, model);

  },


  /**
   * Busca el primer modelo cuyo campo indicado coincida con el valor dado.
   *
   * @param {string} entity    Nombre de la entidad.
   * @param {string} fieldName Nombre lógico del campo a comparar.
   * @param {*}      value     Valor buscado.
   * @return {?Object} Modelo encontrado o null.
   */
  findByField: function (entity, fieldName, value) {

    return findModelByField_(entity, fieldName, value);

  },


  /**
   * Busca un modelo por su clave (campo "id" del Schema).
   *
   * @param {string} entity Nombre de la entidad.
   * @param {string} id     Identificador UUID.
   * @return {?Object} Modelo encontrado o null.
   */
  findById: function (entity, id) {

    var key = getSchema(entity).key;

    return findModelByField_(entity, key, id);

  },


  /**
   * Devuelve todos los modelos existentes (filas con clave no vacía).
   *
   * @param {string} entity Nombre de la entidad.
   * @return {!Array<Object>} Modelos.
   */
  findAll: function (entity) {

    return findAllModels_(entity);

  }


});


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Devuelve el libro activo.
 *
 * @return {!Spreadsheet}
 * @private
 */
function getSpreadsheet_() {

  return SpreadsheetApp.getActiveSpreadsheet();

}


/**
 * Obtiene la hoja asociada a la entidad (schema.sheet = CONFIG.sheets.*).
 *
 * @param {string} entity Nombre de la entidad.
 * @return {!Sheet}
 * @throws {Error} Si la hoja no existe en el libro.
 * @private
 */
function getSheet_(entity) {

  var nombreHoja = getSchema(entity).sheet;

  var hoja = getSpreadsheet_().getSheetByName(nombreHoja);

  if (!hoja) {

    throw new Error(
      "Database: no existe la hoja '" + nombreHoja + "' para la entidad '" +
      entity + "'. Créela antes de operar (ver SheetSetupService futuro).");

  }

  return hoja;

}


/**
 * Encabezados de la entidad, en el orden de columnas del Schema.
 *
 * @param {string} entity Nombre de la entidad.
 * @return {!Array<string>}
 * @private
 */
function getHeaders_(entity) {

  return getSchemaHeaders(entity);

}


/**
 * Convierte un modelo en una fila (arreglo) ordenada por índice de columna.
 *
 * @param {string} entity Nombre de la entidad.
 * @param {!Object} model Modelo.
 * @return {!Array} Fila lista para setValues.
 * @private
 */
function modelToRow_(entity, model) {

  model = model || {};

  return getSchemaFields(entity).map(function (field) {

    var valor = model[field.name];

    return (valor === undefined) ? createDefaultValue_(field) : valor;

  });

}


/**
 * Localiza la primera fila disponible: aquella cuya columna CLAVE (field.key)
 * esté vacía. Lee sólo esa columna desde la fila 2 hasta getMaxRows. Si no hay
 * espacio, inserta filas al final y devuelve la siguiente.
 *
 * @param {string} entity Nombre de la entidad.
 * @return {number} Número de fila disponible (1-indexado).
 * @private
 */
function findFirstAvailableRow_(entity) {

  var hoja = getSheet_(entity);

  var esquema = getSchema(entity);

  var campoClave = getSchemaField(entity, esquema.key);

  if (!campoClave) {

    throw new Error(
      "Database: la entidad '" + entity + "' no define el campo clave '" +
      esquema.key + "' en el Schema.");

  }

  var colClave = campoClave.index;          // 1-indexado

  var maxFilas = hoja.getMaxRows();

  // Si sólo hay encabezado (o menos), la fila 2 está disponible.
  if (maxFilas < 2) {

    hoja.insertRowsAfter(hoja.getMaxRows(), 2 - maxFilas);

    return 2;

  }

  var total = maxFilas - 1;                 // desde la fila 2 hasta el final

  var valoresClave = hoja.getRange(2, colClave, total, 1).getValues();

  for (var i = 0; i < valoresClave.length; i++) {

    var celda = valoresClave[i][0];

    if (celda === "" || celda === null) {

      return i + 2;                         // offset: el arreglo empieza en fila 2

    }

  }

  // No hay huecos: agregar una fila al final y usarla.
  hoja.insertRowsAfter(maxFilas, 1);

  return maxFilas + 1;

}


/**
 * Aplica validaciones y formatos operativos sobre la fila recién escrita.
 *
 * Adaptado al dominio de CONTRATACIÓN (sin round-robin ni lista fija de
 * responsables):
 *   (a) ESTADO → regla de lista con Object.values(ENUM.Estado);
 *   (b) TIPO ORDEN CONTRACTUAL → regla de lista con sus allowedValues, sólo si
 *       el campo existe y los declara;
 *   (c) RESPONSABLE → NO se valida (texto libre/manual);
 *   (d) cada campo BOOLEAN → casilla de verificación; valor inicial false si el
 *       modelo no trae un booleano explícito.
 *
 * @param {string} entity Nombre de la entidad.
 * @param {!Sheet} hoja   Hoja de la entidad.
 * @param {number} fila   Fila escrita (1-indexado).
 * @param {!Object} model Modelo insertado.
 * @private
 */
function applyOperationalValidations_(entity, hoja, fila, model) {

  // --- (a) ESTADO: lista desplegable con los valores del enum ---
  aplicarListaCampo_(entity, hoja, fila, "estado", enumValores(ENUM.Estado));


  // --- (b) TIPO ORDEN CONTRACTUAL: lista sólo si existe y declara valores ---
  var campoOrden = getSchemaField(entity, "tipoOrdenContractual");

  if (campoOrden && campoOrden.allowedValues && campoOrden.allowedValues.length) {

    aplicarListaCampo_(
      entity, hoja, fila, "tipoOrdenContractual", campoOrden.allowedValues);

  }


  // --- (b2) TIPO DOCUMENTO: lista desplegable (CONFIG.listas.tiposDocumento) ---
  // Se aplica por nombre de campo para que la fila nueva ya traiga el
  // desplegable (consistencia con SheetSetupService).
  aplicarListaCampo_(
    entity, hoja, fila, "tipoDocumento", CONFIG.listas.tiposDocumento);


  // --- (b3) TIPO DE EMPRESA: lista desplegable (CONFIG.listas.tiposEmpresa) ---
  aplicarListaCampo_(
    entity, hoja, fila, "tipoEmpresa", CONFIG.listas.tiposEmpresa);


  // --- (c) RESPONSABLE: intencionalmente SIN validación (manual/libre) ---


  // --- (d) Campos BOOLEAN (checks de hito): casilla + inicial false ---
  getSchemaFields(entity).forEach(function (field) {

    if (field.type !== FIELD_TYPE.BOOLEAN) {

      return;

    }

    var rango = hoja.getRange(fila, field.index);

    var regla = SpreadsheetApp.newDataValidation()
      .requireCheckbox()
      .build();

    rango.setDataValidation(regla);

    // Valor inicial: usar el del modelo si es booleano; si no, false.
    var valor = model ? model[field.name] : undefined;

    rango.setValue(valor === true ? true : false);

  });

}


/**
 * Aplica una regla de validación de lista desplegable a la columna de un
 * campo, en una fila concreta. Si el campo no existe en el Schema, se omite.
 *
 * @param {string} entity   Nombre de la entidad.
 * @param {!Sheet} hoja     Hoja de la entidad.
 * @param {number} fila     Fila (1-indexado).
 * @param {string} campo    Nombre lógico del campo.
 * @param {!Array<string>} valores Valores permitidos.
 * @private
 */
function aplicarListaCampo_(entity, hoja, fila, campo, valores) {

  var def = getSchemaField(entity, campo);

  if (!def) {

    return;   // robusto: campo inexistente → omitir sin romper.

  }

  var rango = hoja.getRange(fila, def.index);

  var regla = SpreadsheetApp.newDataValidation()
    .requireValueInList(valores, true)
    .setAllowInvalid(false)
    .build();

  rango.setDataValidation(regla);

}


/**
 * Inserta un modelo: busca fila disponible, escribe la fila, aplica
 * validaciones operativas y devuelve el número de fila.
 *
 * @param {string} entity Nombre de la entidad.
 * @param {!Object} model Modelo.
 * @return {number} Fila escrita (1-indexado).
 * @private
 */
function insertModel_(entity, model) {

  var hoja = getSheet_(entity);

  var fila = findFirstAvailableRow_(entity);

  var valores = modelToRow_(entity, model);

  hoja.getRange(fila, 1, 1, valores.length).setValues([valores]);

  applyOperationalValidations_(entity, hoja, fila, model);

  return fila;

}


/**
 * Lee todas las filas de datos de la hoja (desde la fila 2) y las devuelve
 * como arreglo de arreglos. Función base de las búsquedas.
 *
 * @param {string} entity Nombre de la entidad.
 * @return {!Array<Array>} Filas de datos (sin encabezado).
 * @private
 */
function leerFilas_(entity) {

  var hoja = getSheet_(entity);

  var ultima = hoja.getLastRow();

  if (ultima < 2) {

    return [];

  }

  var totalCol = getSchemaFields(entity).length;

  return hoja.getRange(2, 1, ultima - 1, totalCol).getValues();

}


/**
 * Busca el primer modelo cuyo campo coincida con el valor dado. Ignora filas
 * cuya clave esté vacía (filas no usadas).
 *
 * @param {string} entity    Nombre de la entidad.
 * @param {string} fieldName Campo a comparar.
 * @param {*}      value     Valor buscado.
 * @return {?Object} Modelo o null.
 * @private
 */
function findModelByField_(entity, fieldName, value) {

  var campo = getSchemaField(entity, fieldName);

  if (!campo) {

    throw new Error(
      "Database: el campo '" + fieldName + "' no existe en la entidad '" +
      entity + "'.");

  }

  var campoClave = getSchemaField(entity, getSchema(entity).key);

  var posCampo = campo.index - 1;

  var posClave = campoClave.index - 1;

  var filas = leerFilas_(entity);

  for (var i = 0; i < filas.length; i++) {

    var fila = filas[i];

    // Omitir filas sin clave (vacías).
    if (fila[posClave] === "" || fila[posClave] === null) {

      continue;

    }

    if (fila[posCampo] === value) {

      return Model.fromRow(entity, fila);

    }

  }

  return null;

}


/**
 * Devuelve todos los modelos de filas con clave no vacía.
 *
 * @param {string} entity Nombre de la entidad.
 * @return {!Array<Object>} Modelos.
 * @private
 */
function findAllModels_(entity) {

  var campoClave = getSchemaField(entity, getSchema(entity).key);

  var posClave = campoClave.index - 1;

  var filas = leerFilas_(entity);

  var modelos = [];

  filas.forEach(function (fila) {

    if (fila[posClave] !== "" && fila[posClave] !== null) {

      modelos.push(Model.fromRow(entity, fila));

    }

  });

  return modelos;

}


// ============================================================================
//  PRUEBAS MANUALES
//  (requieren el libro de Sheets con la hoja de seguimiento ya creada)
// ============================================================================


/**
 * Imprime los encabezados que Database espera en la hoja de seguimiento.
 */
function testSolicitudDatabaseHeaders() {

  Logger.log("=== testSolicitudDatabaseHeaders ===");

  var headers = getHeaders_("solicitud");

  Logger.log("Total columnas: " + headers.length);

  headers.forEach(function (h, i) {

    Logger.log("  " + (i + 1) + ". " + h);

  });

  Logger.log("=== fin testSolicitudDatabaseHeaders ===");

}


/**
 * Crea un modelo de prueba y lo inserta en la hoja de seguimiento.
 */
function testCreateSolicitudDatabase() {

  Logger.log("=== testCreateSolicitudDatabase ===");

  var modelo = Model.merge("solicitud", {

    numeroProceso: "FO-TEST-0001",

    contratista: "Proveedor de Prueba S.A.S.",

    correo: "prueba@example.com",

    fechaEnvio: new Date(),

    fechaRadicado: new Date(),

    estado: ENUM.Estado.RADICADA

  });

  var fila = Database.insert("solicitud", modelo);

  Logger.log("Insertado en fila: " + fila);

  Logger.log("=== fin testCreateSolicitudDatabase ===");

}


/**
 * Busca por un campo concreto (contratista) tras la inserción de prueba.
 */
function testFindSolicitud() {

  Logger.log("=== testFindSolicitud ===");

  var modelo = Database.findByField(
    "solicitud", "contratista", "Proveedor de Prueba S.A.S.");

  Logger.log(modelo
    ? "Encontrado: " + modelo.numeroProceso + " | " + modelo.estado
    : "No encontrado.");

  Logger.log("=== fin testFindSolicitud ===");

}


/**
 * Busca por clave (id). Primero toma el primer modelo existente y luego lo
 * recupera por su id para verificar el camino findById.
 */
function testFindSolicitudById() {

  Logger.log("=== testFindSolicitudById ===");

  var todos = Database.findAll("solicitud");

  Logger.log("Total solicitudes: " + todos.length);

  if (todos.length > 0) {

    var id = todos[0].id;

    var modelo = Database.findById("solicitud", id);

    Logger.log(modelo
      ? "findById OK: " + modelo.numeroProceso
      : "findById devolvió null (ERROR).");

  }

  Logger.log("=== fin testFindSolicitudById ===");

}
