/**
 * ============================================================================
 *  12_RefrescoDiasService.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Servicio de REFRESCO de los DÍAS DE RADICACIÓN y su SEMÁFORO visual.
 *
 *  El usuario pidió un indicador "en vivo" de los días hábiles de radicación
 *  con un color por celda según el semáforo. Un disparador onChange por cada
 *  edición NO es sostenible (se dispararía demasiado), así que el refresco se
 *  hace UNA VEZ AL INICIAR CADA DÍA mediante un disparador de tiempo diario.
 *
 *  Qué hace refrescarDiasRadicacion():
 *    1. Recorre todas las solicitudes (Database.findAll("solicitud")).
 *    2. Para cada solicitud que NO esté FINALIZADA, recalcula:
 *         diasRadicacion = DiasRadicacionService.contarDiasHabiles(
 *             fechaRadicado, hoy)
 *       y escribe el valor en la columna DÍAS DE RADICACIÓN de esa fila.
 *    3. Pinta el fondo de la celda según DiasRadicacionService.semaforo(dias):
 *         VERDE    → #C6EFCE   (verde claro)
 *         AMARILLO → #FFEB9C   (amarillo claro)
 *         ROJO     → #FFC7CE   (rojo claro)
 *       (colores típicos de semáforo en Google Sheets).
 *
 *  Las solicitudes FINALIZADAS se omiten: su proceso ya cerró y no tiene
 *  sentido seguir contando días de radicación.
 *
 *  Activación: el usuario debe ejecutar instalarTriggerDiario() UNA VEZ desde
 *  el editor de Apps Script (o desde el menú SGC → "Activar refresco diario de
 *  días") para crear el disparador de tiempo que corre a las 6:00 a.m. (hora
 *  del script, America/Bogota).
 *
 *  API pública:
 *    · refrescarDiasRadicacion()  → {total, actualizadas, omitidas} (función
 *                                    objetivo del disparador diario).
 *    · instalarTriggerDiario()    → crea/reemplaza el disparador de tiempo.
 * ============================================================================
 */


// Nombre de la función objetivo del disparador diario (debe coincidir con la
// función global de abajo). Se centraliza para evitar cadenas repetidas.
const REFRESCO_FUNCION_DIARIA = "refrescarDiasRadicacion";

// Hora del día (0–23, hora del script) a la que corre el refresco diario.
const REFRESCO_HORA_DIARIA = 6;

// Colores de fondo del semáforo (hex suaves, estilo Google Sheets).
const REFRESCO_COLORES = Object.freeze({

  VERDE: "#C6EFCE",

  AMARILLO: "#FFEB9C",

  ROJO: "#FFC7CE",

  // Fondo neutro para filas que se omiten o no clasifican (blanco).
  NEUTRO: "#FFFFFF"

});


/**
 * Recalcula los DÍAS DE RADICACIÓN de todas las solicitudes no finalizadas y
 * aplica el color de semáforo a cada celda. Es la función objetivo del
 * disparador de tiempo diario.
 *
 * @return {{total: number, actualizadas: number, omitidas: number}} Resumen de
 *     la ejecución.
 */
function refrescarDiasRadicacion() {

  var entidad = "solicitud";

  var hoy = new Date();

  var campoDias = getSchemaField(entidad, "diasRadicacion");

  if (!campoDias) {

    throw new Error(
      "RefrescoDiasService: la entidad '" + entidad + "' no define el campo " +
      "'diasRadicacion' en el Schema.");

  }

  var hoja = SpreadsheetApp.getActiveSpreadsheet()
    .getSheetByName(getSchema(entidad).sheet);

  if (!hoja) {

    throw new Error(
      "RefrescoDiasService: no existe la hoja '" + getSchema(entidad).sheet +
      "'. Ejecute la configuración de la hoja de seguimiento primero.");

  }

  var campoClave = getSchemaField(entidad, getSchema(entidad).key);

  var ultima = hoja.getLastRow();

  var resumen = { total: 0, actualizadas: 0, omitidas: 0 };

  if (ultima < 2) {

    return resumen;   // sólo encabezado (o vacía): nada que refrescar.

  }


  // Leer todas las filas de datos de una sola vez.
  var totalCol = getSchemaFields(entidad).length;

  var filas = hoja.getRange(2, 1, ultima - 1, totalCol).getValues();

  var posClave = campoClave.index - 1;

  var posDias = campoDias.index - 1;

  var posRadicado = getSchemaField(entidad, "fechaRadicado").index - 1;

  var posEstado = getSchemaField(entidad, "estado").index - 1;


  for (var i = 0; i < filas.length; i++) {

    var fila = filas[i];

    // Omitir filas sin clave (no usadas).
    if (fila[posClave] === "" || fila[posClave] === null) {

      continue;

    }

    resumen.total++;

    var numeroFila = i + 2;   // offset: el arreglo empieza en la fila 2.

    var celda = hoja.getRange(numeroFila, campoDias.index);


    // --- Omitir solicitudes FINALIZADAS (el proceso ya cerró) ---
    if (fila[posEstado] === ENUM.Estado.FINALIZADA) {

      celda.setBackground(REFRESCO_COLORES.NEUTRO);

      resumen.omitidas++;

      continue;

    }


    // --- Normalizar la FECHA RADICADO (puede venir como Date o string) ---
    var fechaRadicado = parsearFechaRefresco_(fila[posRadicado]);

    if (!fechaRadicado) {

      // Sin fecha de radicado interpretable: no se puede calcular; se omite.
      resumen.omitidas++;

      continue;

    }


    // --- Recalcular días hábiles y pintar el semáforo ---
    var dias = DiasRadicacionService.contarDiasHabiles(fechaRadicado, hoy);

    celda.setValue(dias);

    celda.setBackground(colorSemaforo_(dias));

    resumen.actualizadas++;

  }


  // Forzar el volcado de los cambios a la hoja.
  SpreadsheetApp.flush();

  Logger.log(
    "refrescarDiasRadicacion: total=" + resumen.total +
    " actualizadas=" + resumen.actualizadas +
    " omitidas=" + resumen.omitidas);

  return resumen;

}


/**
 * Crea (o reemplaza) el disparador de TIEMPO diario que ejecuta
 * refrescarDiasRadicacion() a las REFRESCO_HORA_DIARIA (hora del script).
 *
 * Antes de crear, elimina cualquier disparador existente que apunte a la misma
 * función para no acumular duplicados.
 *
 * INSTRUCCIÓN AL USUARIO: ejecute esta función UNA SOLA VEZ desde el editor de
 * Apps Script (o desde el menú SGC → "Activar refresco diario de días") para
 * activar el refresco automático. Apps Script pedirá autorización la primera
 * vez.
 *
 * @return {{creado: boolean, eliminados: number, hora: number}} Resumen.
 */
function instalarTriggerDiario() {

  // --- Eliminar disparadores previos de la misma función (evita duplicados) ---
  var eliminados = eliminarTriggersRefresco_();


  // --- Crear el nuevo disparador de tiempo diario ---
  ScriptApp.newTrigger(REFRESCO_FUNCION_DIARIA)
    .timeBased()
    .everyDays(1)
    .atHour(REFRESCO_HORA_DIARIA)
    .create();

  Logger.log(
    "instalarTriggerDiario: disparador diario creado para '" +
    REFRESCO_FUNCION_DIARIA + "' a las " + REFRESCO_HORA_DIARIA +
    ":00 (se eliminaron " + eliminados + " previos).");

  return { creado: true, eliminados: eliminados, hora: REFRESCO_HORA_DIARIA };

}


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Elimina todos los disparadores del proyecto que apunten a la función de
 * refresco diario.
 *
 * @return {number} Cantidad de disparadores eliminados.
 * @private
 */
function eliminarTriggersRefresco_() {

  var triggers = ScriptApp.getProjectTriggers();

  var eliminados = 0;

  triggers.forEach(function (trigger) {

    if (trigger.getHandlerFunction() === REFRESCO_FUNCION_DIARIA) {

      ScriptApp.deleteTrigger(trigger);

      eliminados++;

    }

  });

  return eliminados;

}


/**
 * Devuelve el color de fondo del semáforo para una cantidad de días hábiles,
 * reutilizando la clasificación de DiasRadicacionService.semaforo().
 *
 * @param {number} dias Días hábiles transcurridos.
 * @return {string} Color hex de fondo.
 * @private
 */
function colorSemaforo_(dias) {

  var clasificacion = DiasRadicacionService.semaforo(dias);

  if (clasificacion === ENUM.Semaforo.VERDE) {

    return REFRESCO_COLORES.VERDE;

  }

  if (clasificacion === ENUM.Semaforo.AMARILLO) {

    return REFRESCO_COLORES.AMARILLO;

  }

  if (clasificacion === ENUM.Semaforo.ROJO) {

    return REFRESCO_COLORES.ROJO;

  }

  return REFRESCO_COLORES.NEUTRO;

}


/**
 * Parsea la FECHA RADICADO, que puede llegar como Date (lo habitual al leerla
 * de la hoja) o como cadena "dd/MM/yyyy[ HH:mm:ss]" (formato colombiano).
 * Devuelve un Date o null si no se puede interpretar.
 *
 * Se implementa un parser local (en lugar de depender de parsearFecha_ del
 * Controller) para que este servicio sea autónomo; la lógica de dd/MM/yyyy es
 * equivalente, porque new Date(string) asume MM/dd/yyyy e invertiría día y mes.
 *
 * @param {*} valor Fecha cruda (Date o string).
 * @return {?Date} Fecha interpretada o null.
 * @private
 */
function parsearFechaRefresco_(valor) {

  // Ya es un Date válido.
  if (valor instanceof Date && !isNaN(valor.getTime())) {

    return valor;

  }

  if (valor === null || valor === undefined || valor === "") {

    return null;

  }

  var texto = String(valor).trim();

  // Separar parte de fecha y parte de hora (si existe).
  var partes = texto.split(/\s+/);

  var fecha = partes[0];

  var hora = partes.length > 1 ? partes[1] : "00:00:00";

  // dd/MM/yyyy (acepta separadores "/" o "-").
  var df = fecha.split(/[\/\-]/);

  if (df.length !== 3) {

    return null;

  }

  var dia = parseInt(df[0], 10);

  var mes = parseInt(df[1], 10);

  var anio = parseInt(df[2], 10);

  // hh:mm:ss (minutos y segundos opcionales).
  var hp = hora.split(":");

  var hh = parseInt(hp[0], 10);

  var mm = hp.length > 1 ? parseInt(hp[1], 10) : 0;

  var ss = hp.length > 2 ? parseInt(hp[2], 10) : 0;

  if (isNaN(dia) || isNaN(mes) || isNaN(anio)) {

    return null;

  }

  if (isNaN(hh)) { hh = 0; }

  if (isNaN(mm)) { mm = 0; }

  if (isNaN(ss)) { ss = 0; }

  // Mes 0-indexado en JavaScript.
  var resultado = new Date(anio, mes - 1, dia, hh, mm, ss);

  return isNaN(resultado.getTime()) ? null : resultado;

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Prueba manual del refresco de días de radicación.
 *
 * ADVERTENCIA: escribe en la hoja de seguimiento (recalcula la columna DÍAS DE
 * RADICACIÓN y pinta el fondo del semáforo de las solicitudes no finalizadas).
 * Requiere el libro con la hoja de seguimiento ya creada.
 */
function testRefresco() {

  Logger.log("=== testRefresco ===");

  try {

    var r = refrescarDiasRadicacion();

    Logger.log("total       : " + r.total);

    Logger.log("actualizadas: " + r.actualizadas);

    Logger.log("omitidas    : " + r.omitidas);

  } catch (e) {

    Logger.log("Error: " + e.message);

  }

  Logger.log("=== fin testRefresco ===");

}


/**
 * Prueba de la clasificación de colores del semáforo (sin tocar la hoja).
 */
function testColoresSemaforo() {

  Logger.log("=== testColoresSemaforo ===");

  [0, 7, 8, 12, 13, 20].forEach(function (d) {

    Logger.log("  dias=" + d + " → " + DiasRadicacionService.semaforo(d) +
      " → " + colorSemaforo_(d));

  });

  Logger.log("=== fin testColoresSemaforo ===");

}
