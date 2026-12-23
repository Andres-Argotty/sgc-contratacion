/**
 * ============================================================================
 *  19_EdicionService.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Capa de EDICIÓN EN VIVO de la hoja de seguimiento (disparador onEdit).
 *
 *  Reúne las automatizaciones que reaccionan a la edición MANUAL de celdas en
 *  la hoja de seguimiento (entidad "solicitud"). Expone el disparador SIMPLE
 *  onEdit(e), que Apps Script invoca por sí mismo en cada edición manual del
 *  usuario (NO requiere instalar un activador: los disparadores simples corren
 *  solos cuando la función se llama exactamente "onEdit"). Un disparador simple
 *  NO se dispara con escrituras hechas por scripts (p.ej. el radicado), lo cual
 *  es justo lo que se desea aquí.
 *
 *  Dos responsabilidades, derivadas del dato (sin números mágicos):
 *
 *    (A1) AUTO-ESTAMPAR FECHA DE HITO. Al marcar el CHECK de un hito se estampa
 *         la fecha ACTUAL en la FECHA del mismo par; al desmarcar se limpia. El
 *         mapa check→fecha se DERIVA del Schema por convención de nombres
 *         (check<Hito> ↔ fecha<Hito>), no se codifica a mano.
 *
 *    (A2) RECALCULAR DEPENDENCIA. Al cambiar AREAS o TIPO DOCUMENTO se recalcula
 *         la DEPENDENCIA de esa fila con clasificarDependencia_, cuyas reglas
 *         viven en CONFIG.clasificacionDependencia.
 *
 *  La LÓGICA PURA (limpiarArea_, clasificarDependencia_, mapaCheckFecha_) está
 *  separada de la parte que lee/escribe celdas, de modo que testOnEditDependencia
 *  puede ejercitarla SIN runtime de Sheets.
 * ============================================================================
 */


// ============================================================================
//  DISPARADOR SIMPLE
// ============================================================================


/**
 * Disparador SIMPLE onEdit: se ejecuta en cada edición MANUAL de una celda.
 *
 * Valida que la edición ocurra en la hoja de seguimiento y fuera de la fila de
 * encabezados, y despacha a los dos helpers de automatización. Protegido con
 * try/catch para no mostrar errores molestos en la interfaz; cualquier fallo se
 * registra con Logger.log.
 *
 * @param {!Object} e Evento de edición de Google Sheets (range, value, etc.).
 */
function onEdit(e) {

  try {

    if (!e || !e.range) {

      return;

    }

    var hoja = e.range.getSheet();

    // Actuar SÓLO en la hoja de seguimiento.
    if (hoja.getName() !== CONFIG.sheets.seguimiento) {

      return;

    }

    var fila = e.range.getRow();

    var col = e.range.getColumn();

    // Ignorar la fila de encabezados.
    if (fila <= 1) {

      return;

    }

    // (A1) Auto-estampar/limpiar la fecha si se editó el check de un hito.
    manejarCheckHito_(e, hoja, fila, col);

    // (A2) Recalcular la dependencia si se editó AREAS o TIPO DOCUMENTO.
    var campoAreas = getSchemaField("solicitud", "areas");

    var campoTipoDoc = getSchemaField("solicitud", "tipoDocumento");

    if ((campoAreas && col === campoAreas.index) ||
        (campoTipoDoc && col === campoTipoDoc.index)) {

      recalcularDependencia_(hoja, fila);

    }

  } catch (err) {

    Logger.log("onEdit: error no propagado → " + err);

  }

}


// ============================================================================
//  (A1) AUTO-ESTAMPAR FECHA DE HITO
// ============================================================================


/**
 * Si la celda editada corresponde al CHECK de un hito, estampa (al marcar) o
 * limpia (al desmarcar) la celda de FECHA del mismo par, en la misma fila.
 *
 * @param {!Object} e    Evento de edición.
 * @param {!Sheet}  hoja Hoja de seguimiento.
 * @param {number}  fila Fila editada (1-indexado).
 * @param {number}  col  Columna editada (1-indexado).
 * @private
 */
function manejarCheckHito_(e, hoja, fila, col) {

  var mapa = mapaCheckFecha_();

  // ¿La columna editada es el CHECK de algún hito?
  var colFecha = mapa[col];

  if (!colFecha) {

    return;   // no es un check de hito con fecha asociada.

  }

  // Leer el valor real de la casilla (e.value llega como texto "TRUE"/"FALSE";
  // getValue() devuelve el booleano nativo de la casilla).
  var marcado = hoja.getRange(fila, col).getValue() === true;

  var celdaFecha = hoja.getRange(fila, colFecha);

  if (marcado) {

    celdaFecha.setValue(new Date());

  } else {

    celdaFecha.clearContent();

  }

}


/**
 * Construye el MAPA columna del CHECK → columna de la FECHA del mismo hito,
 * DERIVADO del Schema por convención de nombres: un campo cuyo name empieza
 * por "check" (p.ej. "checkCdp") se empareja con el campo "fecha" + resto
 * (p.ej. "fechaCdp"). Si un check no tiene su fecha, se omite con seguridad.
 *
 * @return {!Object<number, number>} Mapa índiceCheck → índiceFecha (1-indexado).
 * @private
 */
function mapaCheckFecha_() {

  var mapa = {};

  getSchemaFields("solicitud").forEach(function (campo) {

    if (campo.name.indexOf("check") !== 0) {

      return;   // sólo campos que empiezan por "check".

    }

    // "checkCdp" → resto "Cdp" → pareja "fechaCdp".
    var resto = campo.name.substring("check".length);

    var nombreFecha = "fecha" + resto;

    var campoFecha = getSchemaField("solicitud", nombreFecha);

    if (campoFecha) {

      mapa[campo.index] = campoFecha.index;

    }

  });

  return mapa;

}


// ============================================================================
//  (A2) RECALCULAR DEPENDENCIA
// ============================================================================


/**
 * Recalcula y escribe la DEPENDENCIA de una fila a partir de sus celdas AREAS
 * y TIPO DOCUMENTO, usando la lógica pura clasificarDependencia_.
 *
 * @param {!Sheet} hoja Hoja de seguimiento.
 * @param {number} fila Fila (1-indexado).
 * @private
 */
function recalcularDependencia_(hoja, fila) {

  var campoAreas = getSchemaField("solicitud", "areas");

  var campoTipoDoc = getSchemaField("solicitud", "tipoDocumento");

  var campoDependencia = getSchemaField("solicitud", "dependencia");

  if (!campoAreas || !campoTipoDoc || !campoDependencia) {

    return;   // robusto: si falta algún campo en el Schema, no hacer nada.

  }

  var valorAreas = hoja.getRange(fila, campoAreas.index).getValue();

  var valorTipoDoc = hoja.getRange(fila, campoTipoDoc.index).getValue();

  var dependencia = clasificarDependencia_(valorAreas, valorTipoDoc);

  hoja.getRange(fila, campoDependencia.index).setValue(dependencia);

}


// ============================================================================
//  LÓGICA PURA (sin SpreadsheetApp) — testeable aisladamente
// ============================================================================


/**
 * Limpia el valor de AREAS: quita el código numérico inicial y los espacios
 * que le siguen, recorta y pasa a mayúsculas. Deja sólo el TEXTO del área.
 *
 *   "301130101 PROGRAMAS CURRICULARES" → "PROGRAMAS CURRICULARES"
 *
 * @param {*} valor Valor crudo de la celda AREAS.
 * @return {string} Texto del área en mayúsculas, o "" si viene vacío.
 * @private
 */
function limpiarArea_(valor) {

  if (valor === null || valor === undefined) {

    return "";

  }

  return String(valor).replace(/^\d+\s*/, "").trim().toUpperCase();

}


/**
 * Clasifica la DEPENDENCIA a partir del AREA y el TIPO DOCUMENTO, con las
 * reglas PARAMETRIZADAS en CONFIG.clasificacionDependencia:
 *
 *   1. Limpia el AREA (limpiarArea_) para quedarse con su TEXTO.
 *   2. Si el texto es el área UGI (CONFIG...areaUgi), la dependencia depende del
 *      TIPO DOCUMENTO: si contiene el token UGI → dependenciaUgi; si no → el
 *      valor del mapa porArea para esa área.
 *   3. En otro caso, devuelve el valor de porArea para ese texto, o porDefecto
 *      si el área no está en el mapa.
 *
 * Función PURA: no toca la hoja (apta para pruebas sin runtime de Sheets).
 *
 * @param {*} valorAreas   Valor crudo de AREAS (p.ej. "301130101 PROGRAMAS...").
 * @param {*} valorTipoDoc Valor crudo de TIPO DOCUMENTO (p.ej. "ODC_UGI").
 * @return {string} Dependencia clasificada.
 * @private
 */
function clasificarDependencia_(valorAreas, valorTipoDoc) {

  var reglas = CONFIG.clasificacionDependencia;

  var area = limpiarArea_(valorAreas);

  // Caso especial: área que depende del TIPO DOCUMENTO (UGI vs. su valor base).
  if (area === reglas.areaUgi) {

    var tipoDoc = (valorTipoDoc === null || valorTipoDoc === undefined)
      ? "" : String(valorTipoDoc).toUpperCase();

    if (tipoDoc.indexOf(reglas.tokenUgi.toUpperCase()) >= 0) {

      return reglas.dependenciaUgi;

    }

    // Sin token UGI → valor base del mapa (o por defecto si no estuviera).
    return Object.prototype.hasOwnProperty.call(reglas.porArea, area)
      ? reglas.porArea[area]
      : reglas.porDefecto;

  }

  // Caso general: buscar en el mapa; si no está, valor por defecto.
  return Object.prototype.hasOwnProperty.call(reglas.porArea, area)
    ? reglas.porArea[area]
    : reglas.porDefecto;

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Prueba de la lógica PURA de clasificación de dependencia (sin SpreadsheetApp).
 * Ejecutar desde el editor y revisar el registro (Ver → Registros).
 */
function testOnEditDependencia() {

  Logger.log("=== testOnEditDependencia ===");

  var casos = [
    {
      area: "301130101 PROGRAMAS CURRICULARES",
      tipoDoc: "ODC",
      esperado: "POSGRADO"
    },
    {
      area: "301160101 CENTRO DE INVESTIGACION Y EXTENSION",
      tipoDoc: "ODC",
      esperado: "EXTENSION"
    },
    {
      area: "301160101 CENTRO DE INVESTIGACION Y EXTENSION",
      tipoDoc: "ODC_UGI",
      esperado: "UGI"
    },
    {
      area: "301010101 DECANATURA FAC. DE ODONTOLOGIA",
      tipoDoc: "ODC",
      esperado: "GENERICO"
    },
    {
      area: "301050201 JEFATURA DE CLINICAS Y LABORATORIOS",
      tipoDoc: "OSE",
      esperado: "POSGRADO"
    }
  ];

  var todoOk = true;

  casos.forEach(function (caso) {

    var obtenido = clasificarDependencia_(caso.area, caso.tipoDoc);

    var ok = (obtenido === caso.esperado);

    if (!ok) {

      todoOk = false;

    }

    Logger.log(
      (ok ? "OK  " : "FALLA ") +
      "area='" + caso.area + "' tipoDoc='" + caso.tipoDoc +
      "' → obtenido='" + obtenido + "' | esperado='" + caso.esperado + "'");

  });

  Logger.log("Resultado global: " + (todoOk ? "TODOS OK" : "CON FALLAS"));

  Logger.log("=== fin testOnEditDependencia ===");

}


/**
 * Prueba del mapa check→fecha derivado del Schema. Registra cada par para
 * verificación visual (no requiere SpreadsheetApp).
 */
function testMapaCheckFecha() {

  Logger.log("=== testMapaCheckFecha ===");

  var mapa = mapaCheckFecha_();

  Object.keys(mapa).forEach(function (colCheck) {

    Logger.log("  check col " + colCheck + " → fecha col " + mapa[colCheck]);

  });

  Logger.log("Total pares: " + Object.keys(mapa).length);

  Logger.log("=== fin testMapaCheckFecha ===");

}
