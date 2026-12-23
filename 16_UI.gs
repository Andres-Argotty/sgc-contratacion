/**
 * ============================================================================
 *  16_UI.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Capa de INTERFAZ (menús y paneles del lado de la hoja de cálculo).
 *
 *  Construye el menú del complemento y abre el sidebar de notificación. No
 *  contiene lógica de negocio: delega en los servicios correspondientes.
 *
 *  API pública:
 *    · UI.construirMenu()        → crea el menú en la hoja.
 *    · UI.mostrarNotificar()     → abre el sidebar de notificación.
 *
 *  Puentes públicos (para asociar a menús / llamadas directas):
 *    · showNotificarSidebar()
 *    · configurarHojaSeguimiento()
 * ============================================================================
 */


// Nombre del archivo HTML del sidebar de notificación (sin extensión).
const UI_SIDEBAR_NOTIFICAR = "14_NotificarSidebar";


const UI = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Construye el menú del sistema en la hoja de cálculo.
   */
  construirMenu: function () {

    construirMenu_();

  },


  /**
   * Abre el sidebar de notificación.
   */
  mostrarNotificar: function () {

    mostrarNotificarSidebar_();

  }


});


// ============================================================================
//  PUENTES PÚBLICOS
// ============================================================================


/**
 * Puente público: abre el sidebar de notificación (invocable desde el menú).
 */
function showNotificarSidebar() {

  UI.mostrarNotificar();

}


/**
 * Puente público: configura la hoja de seguimiento desde el menú.
 */
function configurarHojaSeguimiento() {

  var r = SheetSetupService.setupSeguimiento();

  SpreadsheetApp.getActiveSpreadsheet().toast(
    "Hoja '" + r.hoja + "' configurada (" + r.columnas + " columnas).",
    CONFIG.app.shortName, 5);

}


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Crea el menú del complemento con sus ítems.
 *
 * @private
 */
function construirMenu_() {

  var ui = SpreadsheetApp.getUi();

  ui.createMenu(CONFIG.app.shortName)
    .addItem("Notificar proceso…", "showNotificarSidebar")
    .addSeparator()
    .addItem("Configurar hoja de seguimiento", "configurarHojaSeguimiento")
    .addToUi();

}


/**
 * Abre el sidebar de notificación a partir del archivo HTML.
 *
 * @private
 */
function mostrarNotificarSidebar_() {

  var html = HtmlService.createHtmlOutputFromFile(UI_SIDEBAR_NOTIFICAR)
    .setTitle("Notificar proceso — " + CONFIG.app.shortName);

  SpreadsheetApp.getUi().showSidebar(html);

}
