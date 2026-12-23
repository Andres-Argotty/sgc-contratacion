/**
 * ============================================================================
 *  03_Schema.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Definición declarativa de esquemas de entidades.
 *
 *  Expone:
 *    · FIELD_TYPE          : tipos de campo soportados.
 *    · createFieldSchema_  : fábrica de definición de campo (valores por
 *                            defecto coherentes, sin números mágicos).
 *    · createEntitySchema_ : fábrica de definición de entidad.
 *    · SCHEMA              : registro de entidades (aquí, "solicitud").
 *    · utilidades de consulta: schemaExists, getSchema, getSchemaFields,
 *      getSchemaField, getSchemaHeaders, getDefaultObject, getRequiredFields,
 *      getGeneratedFields, getEditableFields.
 *
 *  ENTIDAD "solicitud" (hoja de seguimiento):
 *  --------------------------------------------------------------------------
 *  Las columnas VISIBLES siguen el orden exacto definido por el área. Varios
 *  hitos del proceso son PARES de columnas consecutivas con el patrón
 *  acordado:  PRIMERO el CHECK, DESPUÉS la FECHA.  El check auto-estampa la
 *  fecha mediante onEdit (ese disparador NO se implementa en esta entrega;
 *  aquí sólo se modela el Schema).
 *
 *  Campos internos de gestión (id, correo, fechaEnvio, estado, notificador)
 *  se ubican como columnas finales del consolidado; "id" es UUID oculto y
 *  actúa como clave de la entidad.
 * ============================================================================
 */


// ============================================================================
//  Tipos de campo soportados
// ============================================================================
const FIELD_TYPE = Object.freeze({

  STRING: "STRING",

  NUMBER: "NUMBER",

  DATE: "DATE",

  TIMESTAMP: "TIMESTAMP",

  BOOLEAN: "BOOLEAN",

  EMAIL: "EMAIL",

  URL: "URL",

  UUID: "UUID",

  ARRAY: "ARRAY",

  OBJECT: "OBJECT"

});


/**
 * Fábrica de definición de un campo del Schema.
 * Aplica valores por defecto coherentes para no repetir boilerplate.
 *
 * @param {!Object} config Configuración del campo:
 *   - {string}  name         Nombre lógico del campo (clave en el objeto).
 *   - {number}  index        Posición de la columna (1-indexada).
 *   - {string}  header       Encabezado EXACTO en la hoja visible.
 *   - {string}  label        Etiqueta legible / corta.
 *   - {string}  group        Grupo (ENUM.GrupoCampo).
 *   - {string}  type         Tipo (FIELD_TYPE).
 *   - {boolean} required     ¿Obligatorio?
 *   - {boolean} editable     ¿Editable manualmente en la hoja?
 *   - {boolean} generated    ¿Lo genera/calcula el sistema?
 *   - {boolean} hidden       ¿Columna oculta?
 *   - {*}       defaultValue Valor por defecto.
 *   - {?Array}  allowedValues Valores permitidos (o null).
 *   - {number}  width        Ancho sugerido de columna (px).
 *   - {string}  description  Descripción libre.
 * @return {!Object} Definición de campo congelada.
 * @private
 */
function createFieldSchema_(config) {

  config = config || {};

  return Object.freeze({

    name: config.name,

    index: config.index,

    header: config.header || config.name,

    label: config.label || config.header || config.name,

    group: config.group || ENUM.GrupoCampo.GESTION,

    type: config.type || FIELD_TYPE.STRING,

    required: config.required === true,

    editable: config.editable !== false,

    generated: config.generated === true,

    hidden: config.hidden === true,

    defaultValue: (config.defaultValue === undefined) ? null : config.defaultValue,

    allowedValues: config.allowedValues || null,

    width: config.width || 160,

    description: config.description || ""

  });

}


/**
 * Fábrica de definición de una entidad del Schema.
 *
 * @param {!Object} config Configuración de la entidad:
 *   - {string}        name   Nombre lógico de la entidad.
 *   - {string}        sheet  Hoja asociada.
 *   - {string}        key    Nombre del campo clave.
 *   - {!Array<Object>} fields Arreglo de campos (createFieldSchema_).
 * @return {!Object} Definición de entidad congelada.
 * @private
 */
function createEntitySchema_(config) {

  config = config || {};

  return Object.freeze({

    name: config.name,

    sheet: config.sheet,

    key: config.key,

    fields: Object.freeze(config.fields || [])

  });

}


// ============================================================================
//  Registro de esquemas
// ============================================================================
const SCHEMA = Object.freeze({


  // --------------------------------------------------------------------------
  //  Entidad: solicitud (hoja de seguimiento)
  // --------------------------------------------------------------------------
  solicitud: createEntitySchema_({

    name: "solicitud",

    sheet: CONFIG.sheets.seguimiento,

    key: "id",

    fields: [


      // ======================================================================
      //  COLUMNAS VISIBLES (orden exacto definido por el área)
      // ======================================================================

      createFieldSchema_({
        name: "numeroProceso",
        index: 1,
        header: "NUMERO DE PROCESO",
        label: "Número de proceso",
        group: ENUM.GrupoCampo.IDENTIDAD,
        type: FIELD_TYPE.STRING,
        required: true,
        editable: false,
        generated: true,
        width: 160,
        description: "Radicado único del proceso. Lo genera RadicadoService."
      }),

      createFieldSchema_({
        name: "contratista",
        index: 2,
        header: "CONTRATISTA, PROVEEDOR, DOCENTE O DEPENDENCIA BENEFICIARIA",
        label: "Contratista / beneficiario",
        group: ENUM.GrupoCampo.SOLICITANTE,
        type: FIELD_TYPE.STRING,
        required: true,
        editable: true,
        width: 320,
        description: "Nombre del contratista, proveedor, docente o dependencia beneficiaria."
      }),

      createFieldSchema_({
        name: "solicitante",
        index: 3,
        header: "SOLICITANTE",
        label: "Solicitante",
        group: ENUM.GrupoCampo.SOLICITANTE,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 260,
        description: "Nombre del solicitante (jefe de dependencia o director de proyecto). Se mapea del formulario (idx 4 en ODC). Se usa como columna E del archivo externo de notificadores."
      }),

      createFieldSchema_({
        name: "supervisor",
        index: 4,
        header: "SUPERVISOR / INTERVENTOR",
        label: "Supervisor / interventor",
        group: ENUM.GrupoCampo.SOLICITANTE,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 260,
        description: "Nombre del supervisor o interventor. Se mapea del formulario (idx 5 ODC, 23 ATI, 27 SAR)."
      }),

      createFieldSchema_({
        name: "fechaRadicado",
        index: 5,
        header: "FECHA RADICADO",
        label: "Fecha de radicado",
        group: ENUM.GrupoCampo.IDENTIDAD,
        type: FIELD_TYPE.DATE,
        required: true,
        editable: false,
        generated: true,
        width: 130,
        description: "Fecha de radicado. Aplica la regla de fecha de corte (CONFIG.radicado.fechaCorte)."
      }),

      createFieldSchema_({
        name: "responsable",
        index: 6,
        header: "RESPONSABLE",
        label: "Responsable",
        group: ENUM.GrupoCampo.GESTION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 180,
        description: "Responsable del proceso. Asignación MANUAL mediante lista desplegable (sin valores fijos)."
      }),

      createFieldSchema_({
        name: "diasRadicacion",
        index: 7,
        header: "DÍAS DE RADICACIÓN",
        label: "Días de radicación",
        group: ENUM.GrupoCampo.TIEMPOS,
        type: FIELD_TYPE.NUMBER,
        required: false,
        editable: false,
        generated: true,
        defaultValue: 0,
        width: 120,
        description: "Días hábiles transcurridos desde el radicado (semáforo en vivo). Lo calcula DiasRadicacionService."
      }),

      createFieldSchema_({
        name: "tipoDocumento",
        index: 8,
        header: "TIPO DOCUMENTO",
        label: "Tipo documento",
        group: ENUM.GrupoCampo.CONTRATACION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 160,
        description: "Tipo de documento asociado al proceso."
      }),

      createFieldSchema_({
        name: "carpetaProceso",
        index: 9,
        header: "CARPETA DEL PROCESO",
        label: "Carpeta del proceso",
        group: ENUM.GrupoCampo.GESTION,
        type: FIELD_TYPE.URL,
        required: false,
        editable: true,
        width: 200,
        description: "Enlace a la carpeta del proceso (Drive)."
      }),

      createFieldSchema_({
        name: "comentarios",
        index: 10,
        header: "COMENTARIOS",
        label: "Comentarios",
        group: ENUM.GrupoCampo.GESTION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 260,
        description: "Comentarios generales de gestión."
      }),

      createFieldSchema_({
        name: "dependencia",
        index: 11,
        header: "DEPENDENCIA",
        label: "Dependencia",
        group: ENUM.GrupoCampo.SOLICITANTE,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 180,
        description: "Dependencia que origina la solicitud."
      }),

      createFieldSchema_({
        name: "areas",
        index: 12,
        header: "AREAS",
        label: "Áreas",
        group: ENUM.GrupoCampo.GESTION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 160,
        description: "Área(s) involucrada(s) en el proceso."
      }),

      createFieldSchema_({
        name: "comentarioDemora",
        index: 13,
        header: "COMENTARIO POR DEMORA DEL PROCESO",
        label: "Comentario por demora",
        group: ENUM.GrupoCampo.GESTION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 260,
        description: "Justificación / comentario cuando el proceso presenta demora."
      }),

      createFieldSchema_({
        name: "tipoModificacion",
        index: 14,
        header: "TIPO MODIFICACIÓN",
        label: "Tipo modificación",
        group: ENUM.GrupoCampo.CONTRATACION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 160,
        description: "Tipo de modificación del proceso (si aplica)."
      }),

      createFieldSchema_({
        name: "tipoOrdenContractual",
        index: 15,
        header: "TIPO ORDEN CONTRACTUAL",
        label: "Tipo orden contractual",
        group: ENUM.GrupoCampo.CONTRATACION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        allowedValues: enumValores(ENUM.TipoOrdenContractual),
        width: 220,
        description: "Subtipo de orden contractual (ODC/OSE/ODO/OPS/OSU/OCO). Lo asigna el área, NO el formulario."
      }),

      createFieldSchema_({
        name: "numeroOrden",
        index: 16,
        header: "NUMERO DE ORDEN",
        label: "Número de orden",
        group: ENUM.GrupoCampo.CONTRATACION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 150,
        description: "Número de la orden contractual."
      }),

      createFieldSchema_({
        name: "tipoEmpresa",
        index: 17,
        header: "TIPO DE EMPRESA",
        label: "Tipo de empresa",
        group: ENUM.GrupoCampo.CONTRATACION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        // Cambio de Natural/Jurídica (ENUM.TipoPersona) a los códigos
        // "2020"/"2070". La fuente es CONFIG.listas.tiposEmpresa (01_Config.gs
        // se evalúa antes que este Schema, por lo que la referencia es segura).
        allowedValues: CONFIG.listas.tiposEmpresa,
        width: 140,
        description: "Tipo de empresa/tercero (2020/2070). Se asigna manualmente desde la lista desplegable."
      }),


      // ======================================================================
      //  HITOS DEL PROCESO (pares CHECK + FECHA).
      //  Patrón acordado: primero el CHECK (BOOLEAN), después la FECHA (DATE).
      //  El check auto-estampa la fecha vía onEdit (no implementado aquí).
      // ======================================================================

      // --- Revisión de documentos ---
      createFieldSchema_({
        name: "checkRevisionDocumentos",
        index: 18,
        header: "REVISION DOCUMENTOS ✔",
        label: "Check revisión documentos",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.BOOLEAN,
        required: false,
        editable: true,
        defaultValue: false,
        width: 90,
        description: "Casilla de verificación del hito Revisión de documentos."
      }),

      createFieldSchema_({
        name: "fechaRevisionDocumentos",
        index: 19,
        header: "REVISION DOCUMENTOS",
        label: "Fecha revisión documentos",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.DATE,
        required: false,
        editable: false,
        generated: true,
        width: 150,
        description: "Fecha del hito Revisión de documentos (auto-estampada al marcar el check)."
      }),

      // --- CDP ---
      createFieldSchema_({
        name: "checkCdp",
        index: 20,
        header: "CDP ✔",
        label: "Check CDP",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.BOOLEAN,
        required: false,
        editable: true,
        defaultValue: false,
        width: 90,
        description: "Casilla de verificación del hito CDP."
      }),

      createFieldSchema_({
        name: "fechaCdp",
        index: 21,
        header: "CDP",
        label: "Fecha CDP",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.DATE,
        required: false,
        editable: false,
        generated: true,
        width: 130,
        description: "Fecha del hito CDP (auto-estampada al marcar el check)."
      }),

      // --- Orden contractual ---
      createFieldSchema_({
        name: "checkOrdenContractual",
        index: 22,
        header: "ORDEN CONTRACTUAL ✔",
        label: "Check orden contractual",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.BOOLEAN,
        required: false,
        editable: true,
        defaultValue: false,
        width: 90,
        description: "Casilla de verificación del hito Orden contractual."
      }),

      createFieldSchema_({
        name: "fechaOrdenContractual",
        index: 23,
        header: "ORDEN CONTRACTUAL",
        label: "Fecha orden contractual",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.DATE,
        required: false,
        editable: false,
        generated: true,
        width: 150,
        description: "Fecha del hito Orden contractual (auto-estampada al marcar el check)."
      }),

      // --- Envío a revisión ---
      createFieldSchema_({
        name: "checkEnvioRevision",
        index: 24,
        header: "ENVÍO A REVISIÓN ✔",
        label: "Check envío a revisión",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.BOOLEAN,
        required: false,
        editable: true,
        defaultValue: false,
        width: 90,
        description: "Casilla de verificación del hito Envío a revisión."
      }),

      createFieldSchema_({
        name: "fechaEnvioRevision",
        index: 25,
        header: "ENVÍO A REVISIÓN",
        label: "Fecha envío a revisión",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.DATE,
        required: false,
        editable: false,
        generated: true,
        width: 150,
        description: "Fecha del hito Envío a revisión (auto-estampada al marcar el check)."
      }),

      // --- Aval jurídica ---
      createFieldSchema_({
        name: "checkAvalJuridica",
        index: 26,
        header: "AVAL JURIDICA ✔",
        label: "Check aval jurídica",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.BOOLEAN,
        required: false,
        editable: true,
        defaultValue: false,
        width: 90,
        description: "Casilla de verificación del hito Aval jurídica."
      }),

      createFieldSchema_({
        name: "fechaAvalJuridica",
        index: 27,
        header: "AVAL JURIDICA",
        label: "Fecha aval jurídica",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.DATE,
        required: false,
        editable: false,
        generated: true,
        width: 150,
        description: "Fecha del hito Aval jurídica (auto-estampada al marcar el check)."
      }),

      // --- Aval jefe de unidad ---
      createFieldSchema_({
        name: "checkAvalJefeUnidad",
        index: 28,
        header: "AVAL JEFE DE UNIDAD ✔",
        label: "Check aval jefe de unidad",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.BOOLEAN,
        required: false,
        editable: true,
        defaultValue: false,
        width: 90,
        description: "Casilla de verificación del hito Aval jefe de unidad."
      }),

      createFieldSchema_({
        name: "fechaAvalJefeUnidad",
        index: 29,
        header: "AVAL JEFE DE UNIDAD",
        label: "Fecha aval jefe de unidad",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.DATE,
        required: false,
        editable: false,
        generated: true,
        width: 150,
        description: "Fecha del hito Aval jefe de unidad (auto-estampada al marcar el check)."
      }),

      // --- Firma decanatura ---
      createFieldSchema_({
        name: "checkFirmaDecanatura",
        index: 30,
        header: "FIRMA DECANATURA ✔",
        label: "Check firma decanatura",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.BOOLEAN,
        required: false,
        editable: true,
        defaultValue: false,
        width: 90,
        description: "Casilla de verificación del hito Firma decanatura."
      }),

      createFieldSchema_({
        name: "fechaFirmaDecanatura",
        index: 31,
        header: "FIRMA DECANATURA",
        label: "Fecha firma decanatura",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.DATE,
        required: false,
        editable: false,
        generated: true,
        width: 150,
        description: "Fecha del hito Firma decanatura (auto-estampada al marcar el check)."
      }),

      // --- Legalización ---
      createFieldSchema_({
        name: "checkLegalizacion",
        index: 32,
        header: "LEGALIZACION ✔",
        label: "Check legalización",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.BOOLEAN,
        required: false,
        editable: true,
        defaultValue: false,
        width: 90,
        description: "Casilla de verificación del hito Legalización."
      }),

      createFieldSchema_({
        name: "fechaLegalizacion",
        index: 33,
        header: "LEGALIZACION",
        label: "Fecha legalización",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.DATE,
        required: false,
        editable: false,
        generated: true,
        width: 150,
        description: "Fecha del hito Legalización (auto-estampada al marcar el check)."
      }),

      // --- Notificación (par check+fecha; además integra el notificador externo) ---
      createFieldSchema_({
        name: "checkNotificacion",
        index: 34,
        header: "NOTIFICACIÓN ✔",
        label: "Check notificación",
        group: ENUM.GrupoCampo.NOTIFICACION,
        type: FIELD_TYPE.BOOLEAN,
        required: false,
        editable: true,
        defaultValue: false,
        width: 90,
        description: "Casilla del hito Notificación. Al confirmarse, se envía el correo y la solicitud pasa a Finalizada."
      }),

      createFieldSchema_({
        name: "fechaNotificacion",
        index: 35,
        header: "NOTIFICACIÓN",
        label: "Fecha notificación",
        group: ENUM.GrupoCampo.NOTIFICACION,
        type: FIELD_TYPE.DATE,
        required: false,
        editable: false,
        generated: true,
        width: 150,
        description: "Fecha del hito Notificación (se estampa al confirmar el envío del correo con el notificador)."
      }),


      // ======================================================================
      //  TIEMPOS DE CIERRE
      // ======================================================================

      createFieldSchema_({
        name: "diasHabilesProceso",
        index: 36,
        header: "DIAS HÁBILES DEL PROCESO",
        label: "Días hábiles del proceso",
        group: ENUM.GrupoCampo.TIEMPOS,
        type: FIELD_TYPE.NUMBER,
        required: false,
        editable: false,
        generated: true,
        defaultValue: 0,
        width: 150,
        description: "Total de días hábiles tomados hasta la finalización (registro fijo, no cambia de estado)."
      }),


      // ======================================================================
      //  DEVOLUCIÓN (par check+fecha) y su tipo
      // ======================================================================

      createFieldSchema_({
        name: "checkDevolucion",
        index: 37,
        header: "DEVOLUCION ✔",
        label: "Check devolución",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.BOOLEAN,
        required: false,
        editable: true,
        defaultValue: false,
        width: 90,
        description: "Casilla de verificación del hito Devolución."
      }),

      createFieldSchema_({
        name: "fechaDevolucion",
        index: 38,
        header: "DEVOLUCION",
        label: "Fecha devolución",
        group: ENUM.GrupoCampo.HITOS,
        type: FIELD_TYPE.DATE,
        required: false,
        editable: false,
        generated: true,
        width: 150,
        description: "Fecha del hito Devolución (auto-estampada al marcar el check)."
      }),

      createFieldSchema_({
        name: "tipoDevolucion",
        index: 39,
        header: "TIPO DE DEVOLUCION",
        label: "Tipo de devolución",
        group: ENUM.GrupoCampo.GESTION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: true,
        width: 180,
        description: "Motivo / tipo de la devolución (si aplica)."
      }),


      // ======================================================================
      //  CAMPOS INTERNOS DE GESTIÓN (no capturados en el formulario visible).
      //  Se ubican como columnas finales del consolidado. "id" es la clave.
      // ======================================================================

      createFieldSchema_({
        name: "id",
        index: 40,
        header: "ID",
        label: "Identificador interno",
        group: ENUM.GrupoCampo.IDENTIDAD,
        type: FIELD_TYPE.UUID,
        required: true,
        editable: false,
        generated: true,
        hidden: true,
        width: 240,
        description: "Clave UUID interna de la entidad. Columna oculta generada por el sistema."
      }),

      createFieldSchema_({
        name: "correo",
        index: 41,
        header: "CORREO",
        label: "Correo del solicitante",
        group: ENUM.GrupoCampo.AUDITORIA,
        type: FIELD_TYPE.EMAIL,
        required: false,
        editable: false,
        generated: true,
        width: 220,
        description: "Correo del solicitante, tomado del formulario."
      }),

      createFieldSchema_({
        name: "fechaEnvio",
        index: 42,
        header: "FECHA ENVÍO",
        label: "Fecha de envío (marca temporal)",
        group: ENUM.GrupoCampo.AUDITORIA,
        type: FIELD_TYPE.TIMESTAMP,
        required: false,
        editable: false,
        generated: true,
        width: 160,
        description: "Marca temporal original del envío del formulario."
      }),

      createFieldSchema_({
        name: "estado",
        index: 43,
        header: "ESTADO",
        label: "Estado",
        group: ENUM.GrupoCampo.GESTION,
        type: FIELD_TYPE.STRING,
        required: true,
        editable: false,
        generated: true,
        defaultValue: ENUM.Estado.RECIBIDA,
        allowedValues: enumValores(ENUM.Estado),
        width: 120,
        description: "Estado del proceso: Recibida → Radicada → Notificada → Finalizada."
      }),

      createFieldSchema_({
        name: "notificador",
        index: 44,
        header: "NOTIFICADOR",
        label: "Número de notificador",
        group: ENUM.GrupoCampo.NOTIFICACION,
        type: FIELD_TYPE.STRING,
        required: false,
        editable: false,
        generated: true,
        width: 160,
        description: "Número de notificador traído del archivo externo (columna A). Lo produce NotificadorService."
      })


    ]

  })


});


// ============================================================================
//  Utilidades de consulta del Schema
// ============================================================================

/**
 * ¿Existe una entidad con ese nombre?
 * @param {string} entidad Nombre de la entidad.
 * @return {boolean}
 */
function schemaExists(entidad) {

  return Object.prototype.hasOwnProperty.call(SCHEMA, entidad);

}


/**
 * Obtiene la definición completa de una entidad.
 * @param {string} entidad Nombre de la entidad.
 * @return {!Object}
 */
function getSchema(entidad) {

  if (!schemaExists(entidad)) {

    throw new Error("Entidad desconocida en SCHEMA: '" + entidad + "'");

  }

  return SCHEMA[entidad];

}


/**
 * Obtiene los campos de una entidad, ordenados por índice de columna.
 * @param {string} entidad Nombre de la entidad.
 * @return {!Array<Object>}
 */
function getSchemaFields(entidad) {

  return getSchema(entidad).fields.slice().sort(function (a, b) {

    return a.index - b.index;

  });

}


/**
 * Obtiene un campo por su nombre lógico.
 * @param {string} entidad Nombre de la entidad.
 * @param {string} campo   Nombre lógico del campo.
 * @return {?Object} El campo o null si no existe.
 */
function getSchemaField(entidad, campo) {

  var campos = getSchema(entidad).fields;

  for (var i = 0; i < campos.length; i++) {

    if (campos[i].name === campo) {

      return campos[i];

    }

  }

  return null;

}


/**
 * Obtiene los encabezados (header) en el orden de columnas.
 * @param {string} entidad Nombre de la entidad.
 * @return {!Array<string>}
 */
function getSchemaHeaders(entidad) {

  return getSchemaFields(entidad).map(function (campo) {

    return campo.header;

  });

}


/**
 * Construye un objeto con los valores por defecto de cada campo.
 * @param {string} entidad Nombre de la entidad.
 * @return {!Object}
 */
function getDefaultObject(entidad) {

  var objeto = {};

  getSchemaFields(entidad).forEach(function (campo) {

    objeto[campo.name] = campo.defaultValue;

  });

  return objeto;

}


/**
 * Devuelve los campos obligatorios de una entidad.
 * @param {string} entidad Nombre de la entidad.
 * @return {!Array<Object>}
 */
function getRequiredFields(entidad) {

  return getSchemaFields(entidad).filter(function (campo) {

    return campo.required === true;

  });

}


/**
 * Devuelve los campos generados por el sistema.
 * @param {string} entidad Nombre de la entidad.
 * @return {!Array<Object>}
 */
function getGeneratedFields(entidad) {

  return getSchemaFields(entidad).filter(function (campo) {

    return campo.generated === true;

  });

}


/**
 * Devuelve los campos editables manualmente.
 * @param {string} entidad Nombre de la entidad.
 * @return {!Array<Object>}
 */
function getEditableFields(entidad) {

  return getSchemaFields(entidad).filter(function (campo) {

    return campo.editable === true;

  });

}


// ============================================================================
//  Pruebas manuales
// ============================================================================

/**
 * Prueba de integridad del Schema de la solicitud.
 */
function testSolicitudSchema() {

  Logger.log("=== testSolicitudSchema ===");

  var campos = getSchemaFields("solicitud");

  Logger.log("Entidad : " + getSchema("solicitud").name);

  Logger.log("Hoja    : " + getSchema("solicitud").sheet);

  Logger.log("Clave   : " + getSchema("solicitud").key);

  Logger.log("Campos  : " + campos.length);

  // Verificar índices consecutivos y sin duplicados.
  var esperado = 1;

  var ok = true;

  campos.forEach(function (campo) {

    if (campo.index !== esperado) {

      Logger.log("  ⚠ índice inesperado en '" + campo.name +
        "': esperado " + esperado + ", obtenido " + campo.index);

      ok = false;

    }

    esperado++;

  });

  Logger.log("Índices consecutivos: " + (ok ? "OK" : "CON ERRORES"));

  Logger.log("Requeridos: " + getRequiredFields("solicitud").map(function (c) {
    return c.name;
  }).join(", "));

  Logger.log("Generados : " + getGeneratedFields("solicitud").map(function (c) {
    return c.name;
  }).join(", "));

  Logger.log("Editables : " + getEditableFields("solicitud").map(function (c) {
    return c.name;
  }).join(", "));

  Logger.log("=== fin testSolicitudSchema ===");

}


/**
 * Imprime los encabezados de la hoja de seguimiento en orden.
 */
function testSolicitudHeaders() {

  Logger.log("=== testSolicitudHeaders ===");

  getSchemaHeaders("solicitud").forEach(function (header, i) {

    Logger.log((i + 1) + ". " + header);

  });

  Logger.log("=== fin testSolicitudHeaders ===");

}
