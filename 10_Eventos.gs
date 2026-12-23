/**
 * ============================================================================
 *  10_Eventos.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Capa de DISPARADORES (triggers) de Google Apps Script.
 *
 *  Reúne los puntos de entrada que Apps Script invoca por sí mismo y los
 *  delega en la capa correspondiente. NO contiene lógica de negocio.
 *
 *    · onOpen(e)       → al abrir la hoja: construye el menú (UI).
 *    · onFormSubmit(e) → al enviar el formulario: delega en Controller.
 *
 *  NOTA sobre onFormSubmit: para que funcione como disparador instalable debe
 *  configurarse desde "Activadores" (o programáticamente). El disparador
 *  simple homónimo también lo invoca cuando el evento trae e.values.
 * ============================================================================
 */


/**
 * Disparador SIMPLE: se ejecuta al abrir el libro. Construye el menú del
 * sistema para acceder al sidebar de notificación y a la configuración.
 *
 * @param {Object=} e Evento de apertura (no utilizado).
 */
function onOpen(e) {

  UI.construirMenu();

}


/**
 * Disparador "al enviar el formulario". Delega el registro de la solicitud en
 * la capa de orquestación (Controller).
 *
 * @param {!Object} e Evento de Google Forms/Sheets (debe traer e.values).
 * @return {!Object} Resultado del registro (ver Controller.onFormSubmit).
 */
function onFormSubmit(e) {

  return Controller.onFormSubmit(e);

}
