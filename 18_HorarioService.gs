/**
 * ============================================================================
 *  18_HorarioService.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Servicio de HORARIO DE ATENCIÓN y TRASLADO de la FECHA RADICADO.
 *
 *  Rescata la lógica del sistema anterior (notificarOnFormSubmit en el código
 *  heredado, hoy archivado en legacy/Código.js): el Área de Contratación
 *  atiende de LUNES A VIERNES, de 08:00 a. m. a 4:00 p. m. (franja
 *  [horaInicio, horaFin) de CONFIG.horario, con horaFin EXCLUSIVO).
 *
 *  Zona horaria: America/Bogota (CONFIG.system.timezone). El script corre con
 *  ese timeZone en el manifiesto (appsscript.json), de modo que construir
 *  new Date(anio, mes, dia, 8, 0, 0) produce las 08:00 LOCALES de Bogotá.
 *
 *  --------------------------------------------------------------------------
 *  DOS CONCEPTOS DISTINTOS Y SEPARADOS A PROPÓSITO:
 *
 *    (1) fueraDeHorarioParaAviso(fecha) — criterio del sistema VIEJO, usado
 *        sólo para mostrar un RECUADRO INFORMATIVO en el correo de acuse. Es
 *        "fuera de horario" si: finde, festivo, hora < horaInicio (antes de
 *        las 8) o hora >= horaFin (4 p. m. o después). Incluye el caso
 *        "antes de las 8" porque, aunque el trámite igual se atiende ese día,
 *        la solicitud entró cuando el área no estaba atendiendo.
 *
 *    (2) requiereTrasladoRadicacion(fecha) / calcularFechaRadicado(fecha) —
 *        REGLA DE NEGOCIO del traslado de la FECHA RADICADO. Aquí "antes de
 *        las 8" NO traslada: se radica ese MISMO día. Sólo trasladan finde,
 *        festivo y la hora >= horaFin.
 *
 *  Es decir: una solicitud de un día hábil a las 06:30 muestra el aviso
 *  informativo (concepto 1) PERO su fecha de radicado NO se traslada (concepto
 *  2); se radica ese mismo día.
 *  --------------------------------------------------------------------------
 *
 *  TABLA DE TRASLADO (sobre la fecha/hora de ENVÍO, en hora America/Bogota;
 *  la regla de la fecha de corte 12/01/2027 la aplica el Controller APARTE):
 *    · Fin de semana (sáb/dom)          → siguiente día hábil a las 08:00:00.
 *    · Día festivo                       → siguiente día hábil a las 08:00:00.
 *    · Día hábil con hora >= horaFin      → siguiente día hábil a las 08:00:00.
 *    · Día hábil con hora <  horaInicio   → MISMO día, HORA REAL del envío
 *                                           (no se normaliza ni se traslada).
 *    · Día hábil dentro de la franja      → instante real del envío (sin cambio).
 *
 *  API pública (Object.freeze):
 *    · esHorarioAtencion(fecha)          → boolean
 *    · requiereTrasladoRadicacion(fecha) → boolean
 *    · calcularFechaRadicado(fechaEnvio) → Date
 *    · fueraDeHorarioParaAviso(fecha)    → boolean
 * ============================================================================
 */


const HorarioService = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * ¿La fecha cae dentro del horario de atención? (lun-vie, dentro de la franja
   * [horaInicio, horaFin), y NO es festivo ni fin de semana).
   *
   * @param {!Date} fecha Fecha/hora a evaluar.
   * @return {boolean} true si es un momento atendible.
   */
  esHorarioAtencion: function (fecha) {

    if (!DiasRadicacionService.esDiaHabil(fecha)) {

      return false;   // fin de semana o festivo

    }

    var hora = horaDe_(fecha);

    return hora >= CONFIG.horario.horaInicio && hora < CONFIG.horario.horaFin;

  },


  /**
   * ¿La FECHA RADICADO debe trasladarse al siguiente día hábil?
   *
   * true  si: fin de semana, festivo, o día hábil con hora >= horaFin.
   * false si: día hábil con hora < horaInicio (se radica ese mismo día) o
   *           día hábil dentro de la franja.
   *
   * @param {!Date} fecha Fecha/hora de envío a evaluar.
   * @return {boolean}
   */
  requiereTrasladoRadicacion: function (fecha) {

    // Finde o festivo → siempre traslada.
    if (!DiasRadicacionService.esDiaHabil(fecha)) {

      return true;

    }

    // Día hábil: sólo traslada si es a las 16:00 o después.
    return horaDe_(fecha) >= CONFIG.horario.horaFin;

  },


  /**
   * Calcula la FECHA RADICADO aplicando la tabla de traslado por horario.
   *
   * NO aplica la regla de la fecha de corte (12/01); eso lo mantiene el
   * Controller. Este servicio sólo resuelve el traslado por horario.
   *
   * @param {!Date} fechaEnvio Fecha/hora real del envío del formulario.
   * @return {!Date} Fecha de radicado resultante.
   */
  calcularFechaRadicado: function (fechaEnvio) {

    // Finde, festivo o >= horaFin → siguiente día hábil a las 08:00:00.
    if (this.requiereTrasladoRadicacion(fechaEnvio)) {

      return siguienteDiaHabilA0800_(fechaEnvio);

    }

    // Día hábil antes de las 8 a. m. o dentro de la franja → instante real del
    // envío (sin cambio). Por decisión del área, una solicitud en día hábil
    // antes de las 08:00 conserva su hora real de envío.
    return new Date(fechaEnvio.getTime());

  },


  /**
   * ¿Se debe mostrar el recuadro informativo "fuera de horario" en el correo?
   *
   * Criterio del sistema VIEJO: finde, festivo, hora < horaInicio, o
   * hora >= horaFin. (Más amplio que requiereTrasladoRadicacion porque incluye
   * el caso "antes de las 8".)
   *
   * @param {!Date} fecha Fecha/hora de envío a evaluar.
   * @return {boolean}
   */
  fueraDeHorarioParaAviso: function (fecha) {

    // Finde o festivo → fuera de horario.
    if (!DiasRadicacionService.esDiaHabil(fecha)) {

      return true;

    }

    var hora = horaDe_(fecha);

    return hora < CONFIG.horario.horaInicio || hora >= CONFIG.horario.horaFin;

  }


});


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Obtiene la HORA (0–23) de una fecha en la zona horaria del sistema
 * (America/Bogota). Se usa Utilities.formatDate con "HH" para evitar ambigüedad
 * de zona horaria entre el entorno de ejecución y la local del Date.
 *
 * @param {!Date} fecha Fecha a evaluar.
 * @return {number} Hora en formato 24h (0–23).
 * @private
 */
function horaDe_(fecha) {

  return parseInt(
    Utilities.formatDate(fecha, CONFIG.system.timezone, "HH"), 10);

}


/**
 * Avanza al PRÓXIMO día hábil (saltando fines de semana y festivos encadenados)
 * y fija la hora a las 08:00:00 LOCALES (Bogotá).
 *
 * Parte del día SIGUIENTE al de la fecha dada (date + 1) y avanza de día en día
 * hasta encontrar un día hábil, según DiasRadicacionService.esDiaHabil.
 *
 * Como el manifiesto fija timeZone = America/Bogota, construir
 * new Date(anio, mes, dia, 8, 0, 0) produce las 08:00 locales de Bogotá, que es
 * justo lo que se quiere.
 *
 * @param {!Date} fecha Fecha base (la del envío).
 * @return {!Date} Siguiente día hábil a las 08:00:00.
 * @private
 */
function siguienteDiaHabilA0800_(fecha) {

  // Cursor a medianoche del día siguiente para iterar sólo por fecha.
  var cursor = new Date(
    fecha.getFullYear(), fecha.getMonth(), fecha.getDate());

  do {

    cursor.setDate(cursor.getDate() + 1);

  } while (!DiasRadicacionService.esDiaHabil(cursor));

  // Fijar a las 08:00:00 locales del día hábil encontrado.
  return new Date(
    cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 8, 0, 0);

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Verifica la lógica de horario y traslado con fechas concretas de 2027.
 *
 * Referencias 2027 (ver testFestivos2027 en 13_DiasRadicacionService.gs):
 *   · Martes 2027-06-15 10:00 → DENTRO de horario; no traslada (instante real).
 *   · Martes 2027-06-15 06:00 → día hábil antes de las 8; aviso SÍ, pero NO
 *                               traslada; conserva la hora real (06:00).
 *   · Martes 2027-06-15 16:00 → día hábil >= 16; traslada a MIÉ 2027-06-16 08:00.
 *   · Sábado 2027-06-12       → traslada a LUN 2027-06-14 08:00 (no festivo).
 *   · Viernes 2027-06-18 17:00 → traslada a LUN 2027-06-21 08:00.
 *
 * No se ejecuta sin runtime (usa Utilities/CONFIG); se deja como verificación
 * manual de la lógica.
 */
function testHorario() {

  Logger.log("=== testHorario ===");

  // --- Martes 10:00: dentro de horario, sin traslado ---
  var martes10 = new Date(2027, 5, 15, 10, 0, 0);

  Logger.log("Martes 15/06/2027 10:00");

  Logger.log("  esHorarioAtencion : " +
    HorarioService.esHorarioAtencion(martes10) + " (esperado true)");

  Logger.log("  requiereTraslado  : " +
    HorarioService.requiereTrasladoRadicacion(martes10) + " (esperado false)");

  Logger.log("  fechaRadicado     : " +
    fmt_(HorarioService.calcularFechaRadicado(martes10)) +
    " (esperado 15/06/2027 10:00:00)");

  Logger.log("  fueraParaAviso    : " +
    HorarioService.fueraDeHorarioParaAviso(martes10) + " (esperado false)");

  // --- Martes 06:00: día hábil antes de las 8 → conserva hora real, sin traslado ---
  var martes06 = new Date(2027, 5, 15, 6, 0, 0);

  Logger.log("Martes 15/06/2027 06:00");

  Logger.log("  requiereTraslado  : " +
    HorarioService.requiereTrasladoRadicacion(martes06) + " (esperado false)");

  Logger.log("  fechaRadicado     : " +
    fmt_(HorarioService.calcularFechaRadicado(martes06)) +
    " (esperado 15/06/2027 06:00:00 — hora real)");

  Logger.log("  fueraParaAviso    : " +
    HorarioService.fueraDeHorarioParaAviso(martes06) + " (esperado true)");

  // --- Martes 16:00: día hábil >= 16 → traslada a miércoles 08:00 ---
  var martes16 = new Date(2027, 5, 15, 16, 0, 0);

  Logger.log("Martes 15/06/2027 16:00");

  Logger.log("  requiereTraslado  : " +
    HorarioService.requiereTrasladoRadicacion(martes16) + " (esperado true)");

  Logger.log("  fechaRadicado     : " +
    fmt_(HorarioService.calcularFechaRadicado(martes16)) +
    " (esperado 16/06/2027 08:00:00)");

  // --- Sábado: traslada a lunes 08:00 ---
  var sabado = new Date(2027, 5, 12, 11, 0, 0);

  Logger.log("Sábado 12/06/2027 11:00");

  Logger.log("  requiereTraslado  : " +
    HorarioService.requiereTrasladoRadicacion(sabado) + " (esperado true)");

  Logger.log("  fechaRadicado     : " +
    fmt_(HorarioService.calcularFechaRadicado(sabado)) +
    " (esperado 14/06/2027 08:00:00 — lunes)");

  // --- Viernes 17:00: traslada a lunes 08:00 ---
  var viernes17 = new Date(2027, 5, 18, 17, 0, 0);

  Logger.log("Viernes 18/06/2027 17:00");

  Logger.log("  requiereTraslado  : " +
    HorarioService.requiereTrasladoRadicacion(viernes17) + " (esperado true)");

  Logger.log("  fechaRadicado     : " +
    fmt_(HorarioService.calcularFechaRadicado(viernes17)) +
    " (esperado 21/06/2027 08:00:00 — lunes)");

  Logger.log("=== fin testHorario ===");

}


/**
 * Formatea una fecha para los logs de prueba (dd/MM/yyyy HH:mm:ss).
 *
 * @param {!Date} fecha Fecha a formatear.
 * @return {string}
 * @private
 */
function fmt_(fecha) {

  return Utilities.formatDate(
    fecha, CONFIG.system.timezone, "dd/MM/yyyy HH:mm:ss");

}
