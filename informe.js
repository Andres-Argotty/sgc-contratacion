function abrirInforme() {
  var url = "https://lookerstudio.google.com/s/nScre-ln-j4";
  var html = HtmlService.createHtmlOutput(
    '<script>window.open("' + url + '");google.script.host.close();</script>'
  );
  SpreadsheetApp.getUi().showModalDialog(html, 'Abriendo informe...');
}
