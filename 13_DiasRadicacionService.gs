/**
 * ============================================================================
 *  13_DiasRadicacionService.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Servicio de cálculo de DÍAS HÁBILES y SEMÁFORO de radicación.
 *
 *  Autocontenido y testeable. NO usa hoja de festivos: los festivos de
 *  Colombia se calculan POR CÓDIGO para cualquier año, aplicando:
 *
 *    · Festivos de fecha fija (Año Nuevo, Día del Trabajo, Independencia,
 *      Batalla de Boyacá, Inmaculada Concepción, Navidad).
 *    · Festivos trasladables por Ley Emiliani (Ley 51 de 1983): se trasladan
 *      al LUNES siguiente si no caen en lunes.
 *    · Festivos móviles relativos al Domingo de Pascua (Jueves Santo, Viernes
 *      Santo, Ascensión, Corpus Christi, Sagrado Corazón), calculados a partir
 *      del cómputo de Pascua (algoritmo de Butcher / Gauss anónimo).
 *
 *  API pública:
 *    · calcularFestivos(anio)              → Array<Date>  festivos del año.
 *    · esDiaHabil(fecha)                   → boolean      (no finde ni festivo).
 *    · contarDiasHabiles(inicio, fin)      → number       días hábiles entre dos fechas.
 *    · semaforo(dias)                      → ENUM.Semaforo según CONFIG.semaforo.
 * ============================================================================
 */


const DiasRadicacionService = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Calcula todos los festivos nacionales de Colombia para un año dado.
   *
   * @param {number} anio Año (cuatro dígitos, p.ej. 2027).
   * @return {!Array<Date>} Fechas de festivos (medianoche, hora local),
   *     ordenadas ascendentemente.
   */
  calcularFestivos: function (anio) {

    return festivosDe_(anio);

  },


  /**
   * Indica si una fecha es día hábil: no es sábado, no es domingo y no es
   * festivo nacional.
   *
   * @param {!Date} fecha Fecha a evaluar.
   * @return {boolean} true si es hábil.
   */
  esDiaHabil: function (fecha) {

    return esHabil_(fecha);

  },


  /**
   * Cuenta los días hábiles entre dos fechas.
   *
   * Convención: se cuenta de forma EXCLUSIVA en el inicio e INCLUSIVA en el
   * fin; es decir, los días hábiles transcurridos DESPUÉS de 'fechaInicio' y
   * hasta 'fechaFin' inclusive. El mismo día devuelve 0. Si 'fechaFin' es
   * anterior a 'fechaInicio', devuelve 0.
   *
   * @param {!Date} fechaInicio Fecha inicial (p.ej. fecha de radicado).
   * @param {!Date} fechaFin    Fecha final (p.ej. hoy o fecha de cierre).
   * @return {number} Cantidad de días hábiles.
   */
  contarDiasHabiles: function (fechaInicio, fechaFin) {

    var inicio = normalizar_(fechaInicio);

    var fin = normalizar_(fechaFin);

    if (fin.getTime() <= inicio.getTime()) {

      return 0;

    }

    var dias = 0;

    var cursor = new Date(inicio.getTime());

    // Avanzamos un día a la vez, contando sólo los hábiles posteriores al inicio.
    while (cursor.getTime() < fin.getTime()) {

      cursor.setDate(cursor.getDate() + 1);

      if (esHabil_(cursor)) {

        dias++;

      }

    }

    return dias;

  },


  /**
   * Clasifica una cantidad de días hábiles en el semáforo configurado.
   *
   *    VERDE    : dias  <  CONFIG.semaforo.verdeMax
   *    AMARILLO : verdeMax <= dias <= CONFIG.semaforo.amarilloMax
   *    ROJO     : dias  >  CONFIG.semaforo.amarilloMax
   *
   * @param {number} dias Días hábiles transcurridos.
   * @return {string} Valor de ENUM.Semaforo (VERDE / AMARILLO / ROJO).
   */
  semaforo: function (dias) {

    if (dias < CONFIG.semaforo.verdeMax) {

      return ENUM.Semaforo.VERDE;

    }

    if (dias <= CONFIG.semaforo.amarilloMax) {

      return ENUM.Semaforo.AMARILLO;

    }

    return ENUM.Semaforo.ROJO;

  }


});


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Normaliza una fecha a medianoche local (00:00:00) para comparar sólo el día.
 *
 * @param {!Date} fecha Fecha de entrada.
 * @return {!Date} Nueva fecha a medianoche.
 * @private
 */
function normalizar_(fecha) {

  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());

}


/**
 * Calcula el Domingo de Pascua de un año (algoritmo de Butcher / Gauss anónimo,
 * válido para el calendario gregoriano).
 *
 * @param {number} anio Año.
 * @return {!Date} Fecha del Domingo de Pascua (medianoche local).
 * @private
 */
function calcularPascua_(anio) {

  var a = anio % 19;

  var b = Math.floor(anio / 100);

  var c = anio % 100;

  var d = Math.floor(b / 4);

  var e = b % 4;

  var f = Math.floor((b + 8) / 25);

  var g = Math.floor((b - f + 1) / 3);

  var h = (19 * a + b - d - g + 15) % 30;

  var i = Math.floor(c / 4);

  var k = c % 4;

  var l = (32 + 2 * e + 2 * i - h - k) % 7;

  var m = Math.floor((a + 11 * h + 22 * l) / 451);

  var mes = Math.floor((h + l - 7 * m + 114) / 31);   // 3 = marzo, 4 = abril

  var dia = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(anio, mes - 1, dia);

}


/**
 * Suma una cantidad de días a una fecha y devuelve una nueva fecha.
 *
 * @param {!Date} fecha Fecha base.
 * @param {number} dias Días a sumar (pueden ser negativos).
 * @return {!Date} Nueva fecha.
 * @private
 */
function sumarDias_(fecha, dias) {

  var resultado = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());

  resultado.setDate(resultado.getDate() + dias);

  return resultado;

}


/**
 * Traslada una fecha al LUNES siguiente si no cae ya en lunes (Ley Emiliani).
 *
 * @param {!Date} fecha Fecha del festivo.
 * @return {!Date} Fecha trasladada al lunes (o la misma si ya es lunes).
 * @private
 */
function trasladarLunes_(fecha) {

  // getDay(): 0 = domingo, 1 = lunes, ... 6 = sábado.
  var dia = fecha.getDay();

  if (dia === 1) {

    return fecha;

  }

  // Días que faltan para el próximo lunes.
  var faltan = (dia === 0) ? 1 : (8 - dia);

  return sumarDias_(fecha, faltan);

}


/**
 * Genera el listado completo de festivos nacionales de Colombia para un año.
 *
 * @param {number} anio Año.
 * @return {!Array<Date>} Festivos ordenados ascendentemente.
 * @private
 */
function festivosDe_(anio) {

  var festivos = [];

  var pascua = calcularPascua_(anio);


  // ---- Festivos de fecha FIJA (no se trasladan) ----
  festivos.push(new Date(anio, 0, 1));    // Año Nuevo — 1 ene
  festivos.push(new Date(anio, 4, 1));    // Día del Trabajo — 1 may
  festivos.push(new Date(anio, 6, 20));   // Independencia — 20 jul
  festivos.push(new Date(anio, 7, 7));    // Batalla de Boyacá — 7 ago
  festivos.push(new Date(anio, 11, 8));   // Inmaculada Concepción — 8 dic
  festivos.push(new Date(anio, 11, 25));  // Navidad — 25 dic


  // ---- Festivos TRASLADABLES por Ley Emiliani (al lunes siguiente) ----
  festivos.push(trasladarLunes_(new Date(anio, 0, 6)));    // Reyes Magos — 6 ene
  festivos.push(trasladarLunes_(new Date(anio, 2, 19)));   // San José — 19 mar
  festivos.push(trasladarLunes_(new Date(anio, 5, 29)));   // San Pedro y San Pablo — 29 jun
  festivos.push(trasladarLunes_(new Date(anio, 6, 9)));    // Nuestra Señora del Rosario de Chiquinquirá — primer lunes desde 9 jul (Ley 2578 de 2026)
  festivos.push(trasladarLunes_(new Date(anio, 7, 15)));   // Asunción — 15 ago
  festivos.push(trasladarLunes_(new Date(anio, 9, 12)));   // Día de la Raza — 12 oct
  festivos.push(trasladarLunes_(new Date(anio, 10, 1)));   // Todos los Santos — 1 nov
  festivos.push(trasladarLunes_(new Date(anio, 10, 11)));  // Independencia de Cartagena — 11 nov


  // ---- Festivos MÓVILES relativos al Domingo de Pascua ----
  // Jueves Santo y Viernes Santo NO se trasladan (caen jueves/viernes fijos).
  festivos.push(sumarDias_(pascua, -3));                   // Jueves Santo — Pascua − 3
  festivos.push(sumarDias_(pascua, -2));                   // Viernes Santo — Pascua − 2

  // Ascensión, Corpus Christi y Sagrado Corazón SÍ se trasladan al lunes.
  // Base litúrgica: Ascensión = Pascua + 39, Corpus = Pascua + 60,
  // Sagrado Corazón = Pascua + 68. Trasladados al lunes quedan +43, +64, +71.
  festivos.push(trasladarLunes_(sumarDias_(pascua, 39)));  // Ascensión → Pascua + 43
  festivos.push(trasladarLunes_(sumarDias_(pascua, 60)));  // Corpus Christi → Pascua + 64
  festivos.push(trasladarLunes_(sumarDias_(pascua, 68)));  // Sagrado Corazón → Pascua + 71


  // Ordenar ascendentemente.
  festivos.sort(function (a, b) {

    return a.getTime() - b.getTime();

  });

  return festivos;

}


/**
 * Caché simple de festivos por año (por ejecución) para no recalcular en cada
 * iteración de contarDiasHabiles.
 * @private
 */
var FESTIVOS_CACHE_ = {};


/**
 * Devuelve un conjunto (objeto índice) de claves "yyyy-MM-dd" de los festivos
 * de un año, usando caché por ejecución.
 *
 * @param {number} anio Año.
 * @return {!Object<string, boolean>}
 * @private
 */
function festivosIndice_(anio) {

  if (FESTIVOS_CACHE_[anio]) {

    return FESTIVOS_CACHE_[anio];

  }

  var indice = {};

  festivosDe_(anio).forEach(function (fecha) {

    indice[claveFecha_(fecha)] = true;

  });

  FESTIVOS_CACHE_[anio] = indice;

  return indice;

}


/**
 * Clave de fecha "yyyy-MM-dd" (local) para comparar sin la hora.
 *
 * @param {!Date} fecha Fecha.
 * @return {string}
 * @private
 */
function claveFecha_(fecha) {

  var y = fecha.getFullYear();

  var m = ("0" + (fecha.getMonth() + 1)).slice(-2);

  var d = ("0" + fecha.getDate()).slice(-2);

  return y + "-" + m + "-" + d;

}


/**
 * ¿La fecha es día hábil? (no sábado, no domingo, no festivo)
 *
 * @param {!Date} fecha Fecha.
 * @return {boolean}
 * @private
 */
function esHabil_(fecha) {

  var f = normalizar_(fecha);

  var dia = f.getDay();

  if (dia === 0 || dia === 6) {

    return false;   // domingo o sábado

  }

  var indice = festivosIndice_(f.getFullYear());

  return !indice[claveFecha_(f)];

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Imprime los festivos de 2027 y verifica algunas fechas esperadas.
 *
 * Esperado para 2027 (Pascua = domingo 28 de marzo de 2027):
 *   Año Nuevo .................. 2027-01-01 (vie)
 *   Reyes Magos ................ 2027-01-11 (lun, trasladado)
 *   San José ................... 2027-03-22 (lun, trasladado)
 *   Jueves Santo ............... 2027-03-25
 *   Viernes Santo .............. 2027-03-26
 *   Día del Trabajo ............ 2027-05-01 (sáb, no se traslada)
 *   Ascensión .................. 2027-05-10 (lun)
 *   Corpus Christi ............. 2027-05-31 (lun)
 *   Sagrado Corazón ............ 2027-06-07 (lun)
 *   San Pedro y San Pablo ...... 2027-07-05 (lun, trasladado)
 *   N. Sra. del Rosario de Chiquinquirá  2027-07-12 (lun, 9 jul es vie; Ley 2578 de 2026)
 *   Independencia .............. 2027-07-20
 *   Batalla de Boyacá .......... 2027-08-07 (sáb)
 *   Asunción ................... 2027-08-16 (lun, trasladado)
 *   Día de la Raza ............. 2027-10-18 (lun, trasladado)
 *   Todos los Santos ........... 2027-11-01 (lun)
 *   Independencia de Cartagena . 2027-11-15 (lun, trasladado)
 *   Inmaculada Concepción ...... 2027-12-08
 *   Navidad .................... 2027-12-25 (sáb)
 */
function testFestivos2027() {

  Logger.log("=== testFestivos2027 ===");

  var pascua = calcularPascua_(2027);

  Logger.log("Domingo de Pascua 2027: " + claveFecha_(pascua));

  var festivos = DiasRadicacionService.calcularFestivos(2027);

  Logger.log("Total festivos: " + festivos.length + " (esperado 19)");

  festivos.forEach(function (f) {

    Logger.log("  · " + claveFecha_(f));

  });

  Logger.log("=== fin testFestivos2027 ===");

}


/**
 * Verifica el conteo de días hábiles en escenarios conocidos.
 */
function testContarDiasHabiles() {

  Logger.log("=== testContarDiasHabiles ===");

  // Lunes 2027-03-01 a viernes 2027-03-05: 4 días hábiles posteriores al inicio
  // (mar, mié, jue, vie).
  var r1 = DiasRadicacionService.contarDiasHabiles(
    new Date(2027, 2, 1), new Date(2027, 2, 5));

  Logger.log("01→05 mar 2027 (semana completa): " + r1 + " (esperado 4)");

  // Cruza un fin de semana: viernes 2027-03-05 a lunes 2027-03-08 = 1 hábil (lun).
  var r2 = DiasRadicacionService.contarDiasHabiles(
    new Date(2027, 2, 5), new Date(2027, 2, 8));

  Logger.log("05→08 mar 2027 (fin de semana): " + r2 + " (esperado 1)");

  // Semana santa: mié 2027-03-24 a lun 2027-03-29. Jue 25 y vie 26 son festivos,
  // sáb/dom no cuentan → sólo lun 29 = 1 hábil.
  var r3 = DiasRadicacionService.contarDiasHabiles(
    new Date(2027, 2, 24), new Date(2027, 2, 29));

  Logger.log("24→29 mar 2027 (semana santa): " + r3 + " (esperado 1)");

  // Mismo día → 0.
  var r4 = DiasRadicacionService.contarDiasHabiles(
    new Date(2027, 2, 1), new Date(2027, 2, 1));

  Logger.log("mismo día: " + r4 + " (esperado 0)");

  Logger.log("=== fin testContarDiasHabiles ===");

}


/**
 * Verifica la clasificación del semáforo contra los umbrales configurados.
 */
function testSemaforo() {

  Logger.log("=== testSemaforo ===");

  Logger.log("Umbrales: VERDE < " + CONFIG.semaforo.verdeMax +
    " | AMARILLO " + CONFIG.semaforo.verdeMax + "–" + CONFIG.semaforo.amarilloMax +
    " | ROJO > " + CONFIG.semaforo.amarilloMax);

  [0, 7, 8, 10, 12, 13, 20].forEach(function (d) {

    Logger.log("  dias=" + d + " → " + DiasRadicacionService.semaforo(d));

  });

  Logger.log("Esperado: 7→Verde, 8→Amarillo, 12→Amarillo, 13→Rojo");

  Logger.log("=== fin testSemaforo ===");

}
