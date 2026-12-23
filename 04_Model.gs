/**
 * ============================================================================
 *  04_Model.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Capa de MODELO.
 *
 *  Traduce entre el Schema declarativo (03_Schema.gs) y objetos JavaScript
 *  manejables por el resto de capas. NO toca Google Sheets (eso es Database);
 *  sólo construye, fusiona y convierte estructuras de datos en memoria.
 *
 *  API pública:
 *    · Model.create(entity)        → objeto nuevo con valores por defecto.
 *    · Model.merge(entity, data)   → objeto por defecto + datos válidos.
 *    · Model.fromRow(entity, row)  → objeto a partir de una fila de la hoja.
 *
 *  Regla de oro: Model.merge SÓLO acepta propiedades que existan en el Schema
 *  de la entidad; cualquier clave desconocida se ignora silenciosamente para
 *  no contaminar el modelo.
 * ============================================================================
 */


const Model = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Crea un modelo nuevo de la entidad con todos sus valores por defecto.
   *
   * @param {string} entity Nombre de la entidad (p.ej. "solicitud").
   * @return {!Object} Modelo nuevo.
   */
  create: function (entity) {

    return createModel_(entity);

  },


  /**
   * Crea un modelo nuevo y lo fusiona con los datos provistos. Sólo se
   * aceptan claves que existan en el Schema de la entidad.
   *
   * @param {string} entity Nombre de la entidad.
   * @param {!Object} data  Datos a fusionar.
   * @return {!Object} Modelo resultante.
   */
  merge: function (entity, data) {

    return mergeModel_(entity, data);

  },


  /**
   * Convierte una fila de la hoja (arreglo de valores, 0-indexado) en un
   * modelo de la entidad, usando field.index (1-indexado) como mapa.
   *
   * @param {string} entity Nombre de la entidad.
   * @param {!Array} row    Fila de valores leída de la hoja.
   * @return {!Object} Modelo resultante.
   */
  fromRow: function (entity, row) {

    return rowToModel_(entity, row);

  }


});


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Calcula el valor por defecto de un campo del Schema.
 *
 * Prioridad:
 *   1. Si el campo declara defaultValue explícito (distinto de null), se usa.
 *   2. Si el campo es generado, se produce un valor según su tipo:
 *        · UUID      → Utilities.getUuid()
 *        · TIMESTAMP → new Date()
 *   3. En otro caso, valor neutro por tipo.
 *
 * @param {!Object} field Definición de campo (createFieldSchema_).
 * @return {*} Valor por defecto.
 * @private
 */
function createDefaultValue_(field) {

  // (1) Valor por defecto explícito del Schema.
  if (field.defaultValue !== undefined && field.defaultValue !== null) {

    return field.defaultValue;

  }


  // (2) Valores GENERADOS por el sistema.
  if (field.generated === true) {

    if (field.type === FIELD_TYPE.UUID) {

      return Utilities.getUuid();

    }

    if (field.type === FIELD_TYPE.TIMESTAMP) {

      return new Date();

    }

  }


  // (3) Valor neutro por tipo.
  switch (field.type) {

    case FIELD_TYPE.STRING:
      return "";

    case FIELD_TYPE.NUMBER:
      return 0;

    case FIELD_TYPE.BOOLEAN:
      return false;

    case FIELD_TYPE.EMAIL:
      return "";

    case FIELD_TYPE.URL:
      return "";

    case FIELD_TYPE.DATE:
      return null;

    case FIELD_TYPE.TIMESTAMP:
      return null;

    case FIELD_TYPE.UUID:
      return null;

    case FIELD_TYPE.ARRAY:
      return [];

    case FIELD_TYPE.OBJECT:
      return {};

    default:
      return null;

  }

}


/**
 * Construye un modelo nuevo con los valores por defecto de cada campo del
 * Schema, recorriendo los campos ordenados por índice de columna.
 *
 * @param {string} entity Nombre de la entidad.
 * @return {!Object} Modelo nuevo.
 * @private
 */
function createModel_(entity) {

  var modelo = {};

  getSchemaFields(entity).forEach(function (field) {

    modelo[field.name] = createDefaultValue_(field);

  });

  return modelo;

}


/**
 * Fusiona datos sobre un modelo nuevo. Sólo se copian las claves que existan
 * como campos del Schema; las desconocidas se descartan.
 *
 * @param {string} entity Nombre de la entidad.
 * @param {!Object} data  Datos a fusionar.
 * @return {!Object} Modelo resultante.
 * @private
 */
function mergeModel_(entity, data) {

  var modelo = createModel_(entity);

  data = data || {};

  getSchemaFields(entity).forEach(function (field) {

    if (Object.prototype.hasOwnProperty.call(data, field.name)) {

      var valor = data[field.name];

      // Sólo se asignan valores definidos; undefined conserva el default.
      if (valor !== undefined) {

        modelo[field.name] = valor;

      }

    }

  });

  return modelo;

}


/**
 * Convierte una fila de la hoja (arreglo 0-indexado) en un modelo, usando
 * field.index (1-indexado) para localizar la columna de cada campo.
 *
 * @param {string} entity Nombre de la entidad.
 * @param {!Array} row    Fila de valores.
 * @return {!Object} Modelo resultante.
 * @private
 */
function rowToModel_(entity, row) {

  row = row || [];

  var modelo = {};

  getSchemaFields(entity).forEach(function (field) {

    var posicion = field.index - 1;   // la hoja es 1-indexada; el arreglo 0.

    modelo[field.name] = (posicion >= 0 && posicion < row.length)
      ? row[posicion]
      : createDefaultValue_(field);

  });

  return modelo;

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Crea un modelo de solicitud por defecto y lo imprime.
 */
function testCreateSolicitudModel() {

  Logger.log("=== testCreateSolicitudModel ===");

  var modelo = Model.create("solicitud");

  Logger.log("Claves          : " + Object.keys(modelo).length);

  Logger.log("id (UUID generado): " + modelo.id);

  Logger.log("estado (default) : " + modelo.estado);

  Logger.log("diasRadicacion   : " + modelo.diasRadicacion);

  Logger.log("checkCdp (bool)  : " + modelo.checkCdp);

  Logger.log("fechaRadicado    : " + modelo.fechaRadicado);

  Logger.log("=== fin testCreateSolicitudModel ===");

}


/**
 * Fusiona datos conocidos y una clave desconocida (que debe ignorarse).
 */
function testMergeSolicitudModel() {

  Logger.log("=== testMergeSolicitudModel ===");

  var modelo = Model.merge("solicitud", {

    contratista: "Juan Pérez",

    correo: "juan@example.com",

    estado: ENUM.Estado.RADICADA,

    claveInexistente: "DEBE IGNORARSE"

  });

  Logger.log("contratista      : " + modelo.contratista);

  Logger.log("correo           : " + modelo.correo);

  Logger.log("estado           : " + modelo.estado);

  Logger.log("¿ignoró clave?   : " +
    (modelo.claveInexistente === undefined ? "SÍ (OK)" : "NO (ERROR)"));

  Logger.log("=== fin testMergeSolicitudModel ===");

}


/**
 * Convierte una fila simulada en modelo y verifica algunas posiciones.
 */
function testRowToSolicitudModel() {

  Logger.log("=== testRowToSolicitudModel ===");

  // Construir una fila con los encabezados ocupando cada columna (debug).
  var headers = getSchemaHeaders("solicitud");

  var fila = headers.map(function (h, i) {

    return "col" + (i + 1);

  });

  var modelo = Model.fromRow("solicitud", fila);

  Logger.log("numeroProceso (col 1): " + modelo.numeroProceso);

  Logger.log("contratista   (col 2): " + modelo.contratista);

  Logger.log("estado        (col 43): " + modelo.estado);

  Logger.log("notificador   (col 44): " + modelo.notificador);

  Logger.log("=== fin testRowToSolicitudModel ===");

}
