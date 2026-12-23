/**
 * ============================================================================
 *  02_Enums.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Enumeraciones del dominio.
 *
 *  Define la constante global ENUM (congelada con Object.freeze) que centraliza
 *  todos los conjuntos cerrados de valores del dominio: estados del proceso,
 *  tipos de solicitud, subtipos de orden contractual, tipos de persona, estados
 *  del semáforo y grupos de campos del Schema.
 *
 *  Cada enumeración asocia una CLAVE interna (estable, usada en código) con su
 *  ETIQUETA legible (la que se muestra al usuario y se guarda en la hoja).
 * ============================================================================
 */


const ENUM = Object.freeze({


  // ==========================================================================
  //  Estados del proceso de la solicitud.
  //  Cadena de estados: Recibida → Radicada → Notificada → Finalizada.
  // ==========================================================================
  Estado: Object.freeze({

    RECIBIDA: "Recibida",

    RADICADA: "Radicada",

    NOTIFICADA: "Notificada",

    FINALIZADA: "Finalizada"

  }),


  // ==========================================================================
  //  Tipo de solicitud (pregunta general del formulario).
  // ==========================================================================
  TipoSolicitud: Object.freeze({

    ORDEN_CONTRACTUAL: "Solicitud orden contractual",

    ATI: "Autorización de Transferencia Interna",

    SAR: "Servicio Académico Remunerado"

  }),


  // ==========================================================================
  //  Subtipo de orden contractual.
  //
  //  OJO: el subtipo NO lo determina el formulario; lo asigna DESPUÉS el
  //  personal del área mediante una lista desplegable editable en la hoja de
  //  seguimiento (columna TIPO ORDEN CONTRACTUAL).
  // ==========================================================================
  TipoOrdenContractual: Object.freeze({

    ODC: "ODC — Orden de compra",

    OSE: "OSE — Orden de servicio",

    ODO: "ODO — Orden de obra",

    OPS: "OPS — Prestación de servicios personales de apoyo a la gestión",

    OSU: "OSU — Orden de suministro",

    OCO: "OCO — Orden de consultoría"

  }),


  // ==========================================================================
  //  Tipo de persona / empresa del contratista.
  // ==========================================================================
  TipoPersona: Object.freeze({

    NATURAL: "Natural",

    JURIDICA: "Jurídica"

  }),


  // ==========================================================================
  //  Estados del semáforo de días hábiles de radicación.
  //  (ver CONFIG.semaforo para los umbrales)
  // ==========================================================================
  Semaforo: Object.freeze({

    VERDE: "Verde",

    AMARILLO: "Amarillo",

    ROJO: "Rojo"

  }),


  // ==========================================================================
  //  Grupos de campos del Schema.
  //  Se usan para agrupar/organizar los campos de la entidad "solicitud".
  // ==========================================================================
  GrupoCampo: Object.freeze({

    IDENTIDAD: "Identidad",

    SOLICITANTE: "Solicitante",

    CONTRATACION: "Contratación",

    GESTION: "Gestión",

    HITOS: "Hitos",

    TIEMPOS: "Tiempos",

    NOTIFICACION: "Notificación",

    AUDITORIA: "Auditoría"

  })


});


/**
 * Devuelve el arreglo de etiquetas (valores legibles) de una enumeración.
 * Útil para alimentar allowedValues en el Schema o listas desplegables.
 *
 * @param {!Object} enumObj Un sub-objeto de ENUM (p.ej. ENUM.Estado).
 * @return {!Array<string>} Etiquetas en el orden de declaración.
 */
function enumValores(enumObj) {

  return Object.keys(enumObj).map(function (clave) {

    return enumObj[clave];

  });

}


/**
 * Prueba manual de las enumeraciones.
 */
function testEnums() {

  Logger.log("=== testEnums ===");

  Logger.log("Estado            : " + enumValores(ENUM.Estado).join(" | "));

  Logger.log("TipoSolicitud     : " + enumValores(ENUM.TipoSolicitud).join(" | "));

  Logger.log("TipoOrdenContractual: " + enumValores(ENUM.TipoOrdenContractual).join(" | "));

  Logger.log("TipoPersona       : " + enumValores(ENUM.TipoPersona).join(" | "));

  Logger.log("Semaforo          : " + enumValores(ENUM.Semaforo).join(" | "));

  Logger.log("GrupoCampo        : " + enumValores(ENUM.GrupoCampo).join(" | "));

  Logger.log("=== fin testEnums ===");

}
