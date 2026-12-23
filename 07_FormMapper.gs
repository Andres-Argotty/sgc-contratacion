/**
 * ============================================================================
 *  07_FormMapper.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Capa de MAPEO del FORMULARIO → modelo "solicitud".
 *
 *  El formulario de Google es RAMIFICADO: según el TIPO DE SOLICITUD (y, para
 *  órdenes contractuales, según el TIPO DE PERSONA) se diligencian distintos
 *  bloques de preguntas. Google Forms deposita TODAS las columnas posibles en
 *  e.values (arreglo 0-indexado), dejando vacías las de los bloques no usados.
 *
 *  ORDEN EXACTO de columnas en e.values (confirmado por el área):
 *
 *     0  Marca temporal
 *     1  Dirección de correo electrónico
 *     2  Nombre área
 *     3  Elija el tipo de solicitud (orden contractual / ATI / SAR)
 *     ---- Bloque ORDEN CONTRACTUAL (ODC) ----
 *     4  Nombre del Solicitante (Jefe Depend. o Dir. Proyecto)
 *     5  Nombre del SUPERVISOR/INTERVENTOR
 *     6  ¿El contratista es persona? (jurídica / natural)
 *     ---- ODC · persona NATURAL ----
 *     7  NOMBRE COMPLETO DEL PROVEEDOR O CONTRATISTA (natural)
 *     8  NUMERO DE IDENTIFICACIÓN DEL CONTRATISTA
 *     9  1. Solicitud de orden contractual
 *    10  2. Adjunte la oferta económica
 *    11  3. PDF documentos anexos
 *    12  4. Declaración Conflictos (Ley 2013 de 2019)
 *    13  5. Invitación directa e informe de evaluación (si aplica)
 *    14  Responsable de Radicación
 *     ---- ODC · persona JURÍDICA ----
 *    15  NOMBRE COMPLETO DEL PROVEEDOR O CONTRATISTA (jurídica)
 *    16  NUMERO DE IDENTIFICACIÓN PERSONA JURÍDICA
 *    17  1. Solicitud de orden contractual
 *    18  2. Oferta económica
 *    19  3. Invitación Directa si aplica
 *    20  4. Informe de evaluación si aplica
 *    21  5. PDF documentos anexos
 *    22  Responsable de Radicación
 *     ---- Bloque ATI ----
 *    23  NOMBRE COMPLETO SUPERVISOR (ATI)
 *    24  NOMBRE COMPLETO BENEFICIARIO (ATI)
 *    25  SOPORTES ADJUNTOS AUTORIZACIÓN DE TRANSFERENCIA INTERNA
 *    26  Responsable de Radicación
 *     ---- Bloque SAR ----
 *    27  NOMBRE COMPLETO SUPERVISOR (SAR)
 *    28  NOMBRE COMPLETO BENEFICIARIO (SAR)
 *    29  SOPORTES ADJUNTOS SERVICIO ACADÉMICO REMUNERADO
 *    30  Responsable de Radicación
 *
 *  --------------------------------------------------------------------------
 *  MAPEO FORMULARIO → Schema (campos que SÍ existen en la entidad solicitud):
 *    · idx 0  → fechaEnvio   (TIMESTAMP)
 *    · idx 1  → correo        (EMAIL)
 *    · idx 2  → areas + dependencia (ambos reciben el "Nombre área")
 *    · nombre contratista/beneficiario → contratista
 *    · idx 4  → solicitante  (sólo ODC; "" para ATI/SAR)
 *    · idx 5 (ODC) / 23 (ATI) / 27 (SAR) → supervisor
 *    · idx 6  → SÓLO decide natural vs jurídica para leer el bloque del
 *               contratista (NATURAL 7–14 / JURÍDICA 15–22). NO se persiste:
 *               la columna TIPO DE EMPRESA es un código manual 2020/2070.
 *    · responsable de radicación del bloque → responsable
 *
 *  Datos del formulario que NO tienen campo en el Schema actual (se capturan
 *  en memoria para trazabilidad futura, pero Model.merge los descarta porque
 *  no son columnas de la hoja). Se documentan aquí para revisión con el área:
 *    · tipo de solicitud (idx 3)          → sin columna (ATI/SAR/ODC)
 *    · persona natural/jurídica (idx 6)   → sin columna (sólo ramifica lectura)
 *    · identificación del contratista     → sin columna
 *    · soportes / adjuntos (PDF, ofertas) → sin columna
 *  NO se fija tipoOrdenContractual (lo asigna el área luego). NO se genera
 *  radicado aquí (eso lo hace el Controller).
 *  --------------------------------------------------------------------------
 *
 *  API pública:
 *    · FormMapper.toSolicitud(values) → modelo "solicitud" (vía Model.merge).
 * ============================================================================
 */


// ============================================================================
//  Índices de columna del formulario (0-indexado). Centralizados para evitar
//  números mágicos dispersos en la lógica del mapper.
// ============================================================================
const FORM_INDEX = Object.freeze({

  MARCA_TEMPORAL: 0,

  CORREO: 1,

  AREA: 2,

  TIPO_SOLICITUD: 3,


  // Bloque ORDEN CONTRACTUAL (común).
  ODC_SOLICITANTE: 4,

  ODC_SUPERVISOR: 5,

  ODC_TIPO_PERSONA: 6,


  // ODC · persona NATURAL.
  ODC_NAT_NOMBRE: 7,

  ODC_NAT_IDENTIFICACION: 8,

  ODC_NAT_DOC_SOLICITUD: 9,

  ODC_NAT_OFERTA: 10,

  ODC_NAT_ANEXOS: 11,

  ODC_NAT_CONFLICTOS: 12,

  ODC_NAT_INVITACION: 13,

  ODC_NAT_RESPONSABLE: 14,


  // ODC · persona JURÍDICA.
  ODC_JUR_NOMBRE: 15,

  ODC_JUR_IDENTIFICACION: 16,

  ODC_JUR_DOC_SOLICITUD: 17,

  ODC_JUR_OFERTA: 18,

  ODC_JUR_INVITACION: 19,

  ODC_JUR_INFORME: 20,

  ODC_JUR_ANEXOS: 21,

  ODC_JUR_RESPONSABLE: 22,


  // Bloque ATI.
  ATI_SUPERVISOR: 23,

  ATI_BENEFICIARIO: 24,

  ATI_SOPORTES: 25,

  ATI_RESPONSABLE: 26,


  // Bloque SAR.
  SAR_SUPERVISOR: 27,

  SAR_BENEFICIARIO: 28,

  SAR_SOPORTES: 29,

  SAR_RESPONSABLE: 30

});


// Longitud mínima aceptable del arreglo e.values (índice 30 → 31 posiciones).
const FORM_MIN_LENGTH = 31;


const FormMapper = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Convierte el arreglo de respuestas del formulario (e.values) en un modelo
   * "solicitud" fusionando sólo los campos que existen en el Schema.
   *
   * @param {!Array} values Respuestas del formulario (0-indexado).
   * @return {!Object} Modelo "solicitud".
   * @throws {Error} Si values no es un arreglo o es demasiado corto.
   */
  toSolicitud: function (values) {

    return mapearSolicitud_(values);

  }


});


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Lógica principal del mapeo.
 *
 * @param {!Array} values Respuestas del formulario.
 * @return {!Object} Modelo "solicitud".
 * @private
 */
function mapearSolicitud_(values) {

  // --- Validación mínima de estructura ---
  if (!Array.isArray(values)) {

    throw new Error("FormMapper: e.values debe ser un arreglo.");

  }

  if (values.length < FORM_MIN_LENGTH) {

    throw new Error(
      "FormMapper: e.values tiene " + values.length + " posiciones; se " +
      "esperaban al menos " + FORM_MIN_LENGTH + " (formulario ramificado).");

  }


  // --- Datos comunes a todos los bloques ---
  var fechaEnvio = values[FORM_INDEX.MARCA_TEMPORAL];

  var correo = limpiar_(values[FORM_INDEX.CORREO]);

  var area = limpiar_(values[FORM_INDEX.AREA]);

  var tipoSolicitud = clasificarTipoSolicitud_(values[FORM_INDEX.TIPO_SOLICITUD]);


  // --- Datos dependientes del bloque (se resuelven abajo) ---
  var contratista = "";

  var responsable = "";

  var supervisor = "";

  var solicitante = "";


  if (tipoSolicitud === ENUM.TipoSolicitud.ORDEN_CONTRACTUAL) {

    // El solicitante (jefe de dependencia o director de proyecto) y el
    // supervisor/interventor son comunes al bloque ODC (idx 4 y 5).
    solicitante = limpiar_(values[FORM_INDEX.ODC_SOLICITANTE]);

    supervisor = limpiar_(values[FORM_INDEX.ODC_SUPERVISOR]);

    // Dentro de ODC, el índice 6 (natural/jurídica) SÓLO decide de qué bloque
    // de preguntas se leen los datos del contratista (NATURAL: idx 7–14,
    // JURÍDICA: idx 15–22). Ese dato Natural/Jurídica NO se persiste en la
    // hoja: la columna TIPO DE EMPRESA ahora es un código manual 2020/2070
    // (ver CONFIG.listas.tiposEmpresa y 03_Schema.gs), que el área asigna
    // después de radicar. Por eso el modelo NO setea tipoEmpresa.
    var tipoPersona = clasificarTipoPersona_(values[FORM_INDEX.ODC_TIPO_PERSONA]);

    if (tipoPersona === ENUM.TipoPersona.JURIDICA) {

      contratista = limpiar_(values[FORM_INDEX.ODC_JUR_NOMBRE]);

      responsable = limpiar_(values[FORM_INDEX.ODC_JUR_RESPONSABLE]);

    } else {

      // Por defecto se trata como NATURAL (bloque 7–14).
      contratista = limpiar_(values[FORM_INDEX.ODC_NAT_NOMBRE]);

      responsable = limpiar_(values[FORM_INDEX.ODC_NAT_RESPONSABLE]);

    }

  } else if (tipoSolicitud === ENUM.TipoSolicitud.ATI) {

    // ATI: el beneficiario es el nombre que viaja a la columna "contratista".
    contratista = limpiar_(values[FORM_INDEX.ATI_BENEFICIARIO]);

    responsable = limpiar_(values[FORM_INDEX.ATI_RESPONSABLE]);

    // El supervisor de ATI viene del idx 23.
    supervisor = limpiar_(values[FORM_INDEX.ATI_SUPERVISOR]);

    // ATI no captura un "solicitante" como tal; queda vacío (ver nota de cabecera).

  } else if (tipoSolicitud === ENUM.TipoSolicitud.SAR) {

    // SAR: igual que ATI, el beneficiario alimenta "contratista".
    contratista = limpiar_(values[FORM_INDEX.SAR_BENEFICIARIO]);

    responsable = limpiar_(values[FORM_INDEX.SAR_RESPONSABLE]);

    // El supervisor de SAR viene del idx 27.
    supervisor = limpiar_(values[FORM_INDEX.SAR_SUPERVISOR]);

    // SAR tampoco captura un "solicitante" como tal; queda vacío.

  }


  // --- Consolidar SÓLO en campos que existen en el Schema de "solicitud" ---
  // Model.merge descarta cualquier clave que no sea campo del Schema, por lo
  // que es seguro no verificar aquí la existencia de cada columna.
  var datos = {

    fechaEnvio: fechaEnvio,

    correo: correo,

    // El "Nombre área" alimenta tanto AREAS como DEPENDENCIA (la hoja tiene
    // ambas columnas y el formulario sólo captura un dato de origen).
    areas: area,

    dependencia: area,

    contratista: contratista,

    // Solicitante (jefe de dependencia / director de proyecto). Sólo ODC lo
    // captura (idx 4); para ATI/SAR queda "".
    solicitante: solicitante,

    // Supervisor / interventor (idx 5 ODC, 23 ATI, 27 SAR).
    supervisor: supervisor,

    responsable: responsable

    // NOTA: tipoEmpresa NO se mapea desde el formulario. La columna TIPO DE
    // EMPRESA (ahora código 2020/2070) se asigna manualmente desde la hoja; el
    // dato Natural/Jurídica del formulario se usa SÓLO para la ramificación de
    // lectura de bloques (arriba) y se descarta. Al omitir la clave aquí, el
    // campo queda vacío (su defaultValue) al radicar.

  };

  return Model.merge("solicitud", datos);

}


/**
 * Limpia un valor del formulario: lo convierte a cadena y recorta espacios.
 * Devuelve "" para null/undefined.
 *
 * @param {*} valor Valor crudo del formulario.
 * @return {string}
 * @private
 */
function limpiar_(valor) {

  if (valor === null || valor === undefined) {

    return "";

  }

  return String(valor).trim();

}


/**
 * Clasifica el texto del índice 3 (tipo de solicitud) a un valor de
 * ENUM.TipoSolicitud, con comparación TOLERANTE (trim + minúsculas +
 * includes), porque el texto exacto del formulario puede variar
 * ("SOLICITUD ORDEN CONTRACTUAL", "ATI (AUTORIZACIÓN...)", "SAR (SERVICIO...)").
 *
 * Heurística:
 *   · contiene "contractual" u "orden"  → ORDEN_CONTRACTUAL
 *   · contiene "ati" o "transferencia"  → ATI
 *   · contiene "sar" o "académico"/"academico" o "remunerado" → SAR
 *
 * @param {*} valor Texto crudo del índice 3.
 * @return {string} Valor de ENUM.TipoSolicitud, o "" si no se pudo clasificar.
 * @private
 */
function clasificarTipoSolicitud_(valor) {

  var t = limpiar_(valor).toLowerCase();

  if (t === "") {

    return "";

  }

  if (t.indexOf("contractual") >= 0 || t.indexOf("orden") >= 0) {

    return ENUM.TipoSolicitud.ORDEN_CONTRACTUAL;

  }

  if (t.indexOf("ati") >= 0 || t.indexOf("transferencia") >= 0) {

    return ENUM.TipoSolicitud.ATI;

  }

  if (t.indexOf("sar") >= 0 ||
      t.indexOf("académico") >= 0 ||
      t.indexOf("academico") >= 0 ||
      t.indexOf("remunerado") >= 0) {

    return ENUM.TipoSolicitud.SAR;

  }

  return "";

}


/**
 * Clasifica el texto del índice 6 (¿el contratista es persona?) a un valor de
 * ENUM.TipoPersona, con comparación TOLERANTE (trim + minúsculas + includes).
 *
 * Heurística:
 *   · contiene "jur" (jurídica/juridica) → JURIDICA
 *   · contiene "nat" (natural)           → NATURAL
 *   · en otro caso                       → "" (el mapper asume natural)
 *
 * @param {*} valor Texto crudo del índice 6.
 * @return {string} Valor de ENUM.TipoPersona, o "" si no se pudo clasificar.
 * @private
 */
function clasificarTipoPersona_(valor) {

  var t = limpiar_(valor).toLowerCase();

  if (t.indexOf("jur") >= 0) {

    return ENUM.TipoPersona.JURIDICA;

  }

  if (t.indexOf("nat") >= 0) {

    return ENUM.TipoPersona.NATURAL;

  }

  return "";

}


// ============================================================================
//  PRUEBAS MANUALES
//  (arreglos de ejemplo con 31 posiciones; sólo se llenan las del bloque)
// ============================================================================


/**
 * Construye un arreglo de 31 posiciones vacías para las pruebas.
 *
 * @return {!Array<string>}
 * @private
 */
function filaFormularioVacia_() {

  var fila = [];

  for (var i = 0; i < FORM_MIN_LENGTH; i++) {

    fila.push("");

  }

  return fila;

}


/**
 * Prueba: orden contractual, persona NATURAL.
 */
function testFormMapperOrdenNatural() {

  Logger.log("=== testFormMapperOrdenNatural ===");

  var v = filaFormularioVacia_();

  v[FORM_INDEX.MARCA_TEMPORAL] = "01/06/2027 10:30:00";

  v[FORM_INDEX.CORREO] = "solicitante@example.com";

  v[FORM_INDEX.AREA] = "Posgrados";

  v[FORM_INDEX.TIPO_SOLICITUD] = "SOLICITUD ORDEN CONTRACTUAL";

  v[FORM_INDEX.ODC_TIPO_PERSONA] = "Natural";

  v[FORM_INDEX.ODC_NAT_NOMBRE] = "Juan Pérez";

  v[FORM_INDEX.ODC_NAT_RESPONSABLE] = "Analista 1";

  var m = FormMapper.toSolicitud(v);

  Logger.log("correo      : " + m.correo);

  Logger.log("areas       : " + m.areas);

  Logger.log("contratista : " + m.contratista + " (esperado Juan Pérez)");

  Logger.log("tipoEmpresa : '" + m.tipoEmpresa + "' (esperado vacío/null: ya no se mapea)");

  Logger.log("responsable : " + m.responsable + " (esperado Analista 1)");

  Logger.log("=== fin testFormMapperOrdenNatural ===");

}


/**
 * Prueba: orden contractual, persona JURÍDICA.
 */
function testFormMapperOrdenJuridica() {

  Logger.log("=== testFormMapperOrdenJuridica ===");

  var v = filaFormularioVacia_();

  v[FORM_INDEX.MARCA_TEMPORAL] = "01/06/2027 11:00:00";

  v[FORM_INDEX.CORREO] = "empresa@example.com";

  v[FORM_INDEX.AREA] = "Decanatura";

  v[FORM_INDEX.TIPO_SOLICITUD] = "Solicitud orden contractual";

  v[FORM_INDEX.ODC_TIPO_PERSONA] = "Jurídica";

  v[FORM_INDEX.ODC_JUR_NOMBRE] = "Proveedora S.A.S.";

  v[FORM_INDEX.ODC_JUR_RESPONSABLE] = "Analista 2";

  var m = FormMapper.toSolicitud(v);

  Logger.log("contratista : " + m.contratista + " (esperado Proveedora S.A.S.)");

  Logger.log("tipoEmpresa : '" + m.tipoEmpresa + "' (esperado vacío/null: ya no se mapea)");

  Logger.log("responsable : " + m.responsable + " (esperado Analista 2)");

  Logger.log("=== fin testFormMapperOrdenJuridica ===");

}


/**
 * Prueba: ATI.
 */
function testFormMapperATI() {

  Logger.log("=== testFormMapperATI ===");

  var v = filaFormularioVacia_();

  v[FORM_INDEX.MARCA_TEMPORAL] = "02/06/2027 09:00:00";

  v[FORM_INDEX.CORREO] = "ati@example.com";

  v[FORM_INDEX.AREA] = "Investigación";

  v[FORM_INDEX.TIPO_SOLICITUD] = "ATI (AUTORIZACIÓN DE TRANSFERENCIA INTERNA)";

  v[FORM_INDEX.ATI_BENEFICIARIO] = "Dependencia Beneficiaria X";

  v[FORM_INDEX.ATI_RESPONSABLE] = "Analista 3";

  var m = FormMapper.toSolicitud(v);

  Logger.log("contratista : " + m.contratista +
    " (esperado Dependencia Beneficiaria X)");

  Logger.log("tipoEmpresa : '" + m.tipoEmpresa + "' (esperado vacío)");

  Logger.log("responsable : " + m.responsable + " (esperado Analista 3)");

  Logger.log("=== fin testFormMapperATI ===");

}


/**
 * Prueba: SAR.
 */
function testFormMapperSAR() {

  Logger.log("=== testFormMapperSAR ===");

  var v = filaFormularioVacia_();

  v[FORM_INDEX.MARCA_TEMPORAL] = "03/06/2027 08:15:00";

  v[FORM_INDEX.CORREO] = "sar@example.com";

  v[FORM_INDEX.AREA] = "Pregrado";

  v[FORM_INDEX.TIPO_SOLICITUD] = "SAR (SERVICIO ACADÉMICO REMUNERADO)";

  v[FORM_INDEX.SAR_BENEFICIARIO] = "Docente Y";

  v[FORM_INDEX.SAR_RESPONSABLE] = "Analista 4";

  var m = FormMapper.toSolicitud(v);

  Logger.log("contratista : " + m.contratista + " (esperado Docente Y)");

  Logger.log("tipoEmpresa : '" + m.tipoEmpresa + "' (esperado vacío)");

  Logger.log("responsable : " + m.responsable + " (esperado Analista 4)");

  Logger.log("=== fin testFormMapperSAR ===");

}
