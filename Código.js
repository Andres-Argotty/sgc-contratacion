// ==========================================================
// CONFIGURACIÓN DEL LOGO
// ==========================================================

var LOGO_UNAL_FILE_ID = "1_l485I5XdM0Ug3P5sGmIuiJpCNG4YXT2";

// ==========================================================
// NOTIFICACIÓN AL RECIBIR RESPUESTA DEL FORMULARIO
// ==========================================================

function notificarOnFormSubmit(e, opcionesPrueba) {

  opcionesPrueba = opcionesPrueba || null;
  var esPruebaVisual = opcionesPrueba && opcionesPrueba.modo === "VISUAL";

  // ==========================================
  // DATOS BÁSICOS DEL FORMULARIO
  // ==========================================

  var email = e.values[1];
  var nombre = e.values[5];

  // ==========================================
  // GENERAR RADICADO
  // ==========================================

  var registro = esPruebaVisual ? "UNAL_BOG_2026_FO_PRUEBA" : agregarFolioRegistro(e);


  // ==========================================
// VALIDACIÓN DEL HORARIO DE ATENCIÓN
// ==========================================

// Zona horaria institucional.
var zonaHoraria = "America/Bogota";

// Obtener fecha y hora de registro.
var fechaHoraRegistro = esPruebaVisual && opcionesPrueba.fechaSimulada
  ? new Date(opcionesPrueba.fechaSimulada)
  : new Date();

var horaRegistro = parseInt(
  Utilities.formatDate(fechaHoraRegistro, zonaHoraria, "HH"),
  10
);

var minutoRegistro = parseInt(
  Utilities.formatDate(fechaHoraRegistro, zonaHoraria, "mm"),
  10
);

// El horario de atención finaliza a las 4:00 p. m.
var diaSemanaRegistro = parseInt(
  Utilities.formatDate(fechaHoraRegistro, zonaHoraria, "u"), 10
);

// Atención: lunes a viernes, de 08:00 a 15:59.
// Sábados, domingos, antes de las 08:00 y desde las 16:00: fuera de horario.
var fueraHorarioAtencion =
  diaSemanaRegistro >= 6 ||
  horaRegistro < 8 ||
  horaRegistro >= 16;

if (esPruebaVisual) {
  // Datos ficticios: esta ruta no consulta ni modifica hojas de cálculo.
  var proveedor = "Proveedor de prueba S.A.S.";
  var dependencia = "Unidad Administrativa - Facultad de Odontología";
  var fechaRadicacion = "14/11/2026";
} else {
// ==========================================
// ESPERAR A QUE SE CALCULE LA DEPENDENCIA
// ==========================================

var datosSeguimiento = null;

var intentos = 0;
var maxIntentos = 15;

while (intentos < maxIntentos) {

  SpreadsheetApp.flush();

  Utilities.sleep(1000);

  datosSeguimiento = buscarRadicado_(registro);

  if (datosSeguimiento) {

    var tipoDocumento = datosSeguimiento.tipoDocumento
      ? datosSeguimiento.tipoDocumento.toString().trim().toUpperCase()
      : "";

    var dependenciaEncontrada = datosSeguimiento.dependencia
      ? datosSeguimiento.dependencia.toString().trim()
      : "";

    // SAR y ATI no necesitan dependencia ni área.
    var esExcepcion = ["SAR", "ATI"].includes(tipoDocumento);

    // Continuar si es una excepción o si ya existe la dependencia.
    if (esExcepcion || dependenciaEncontrada !== "") {
      break;
    }

  }

  intentos++;
}


// ==========================================
// VALIDAR INFORMACIÓN
// ==========================================

// Verificar que el radicado exista.
if (!datosSeguimiento) {

  throw new Error(
    'No se encontró el radicado "' +
    registro +
    '" en la hoja "SEGUIMIENTO 2026".'
  );

}


// Obtener el tipo de documento.
var tipoDocumento = datosSeguimiento.tipoDocumento
  ? datosSeguimiento.tipoDocumento.toString().trim().toUpperCase()
  : "";


// Identificar los tipos de documento exceptuados.
var esExcepcion = ["SAR", "ATI"].includes(tipoDocumento);


// Validar la dependencia únicamente cuando no sea SAR o ATI.
if (
  !esExcepcion &&
  (
    !datosSeguimiento.dependencia ||
    datosSeguimiento.dependencia.toString().trim() === ""
  )
) {

  throw new Error(
    'El radicado "' +
    registro +
    '" fue encontrado en "SEGUIMIENTO 2026", ' +
    'pero la dependencia de la columna K todavía está vacía. ' +
    'No se enviará el correo para evitar información incompleta.'
  );

}


// ==========================================
// DATOS DE SEGUIMIENTO 2026
// ==========================================

var proveedor = datosSeguimiento.proveedor;
var dependencia = datosSeguimiento.dependencia;
var fechaRadicacion = datosSeguimiento.fechaRadicacion;


// Para SAR y ATI, indicar que el campo no aplica.
if (esExcepcion) {
  dependencia = "No aplica para este tipo de documento (" +
    tipoDocumento +
    ")";
}

}
  // ==========================================
  // FORMATO DE FECHA
  // ==========================================

  if (fechaRadicacion instanceof Date) {
    fechaRadicacion = Utilities.formatDate(
      fechaRadicacion,
      Session.getScriptTimeZone(),
      "dd/MM/yyyy"
    );
  } else if (fechaRadicacion) {
    fechaRadicacion = fechaRadicacion.toString();
  } else {
    fechaRadicacion = "";
  }

  // ==========================================
  // ESCAPAR CONTENIDO PARA HTML
  // ==========================================

  function escapeHtml(texto) {
    return String(texto || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  var nombreHtml = escapeHtml(nombre);
  var emailHtml = escapeHtml(email);
  var dependenciaHtml = escapeHtml(dependencia);
  var proveedorHtml = escapeHtml(proveedor);
  var fechaHtml = escapeHtml(fechaRadicacion);
  var registroHtml = escapeHtml(registro);

  // ==========================================
  // OBTENER LOGO INSTITUCIONAL
  // ==========================================

  var archivoLogo = DriveApp.getFileById(LOGO_UNAL_FILE_ID);
  var logo = archivoLogo.getBlob();


  // =========================================================================
  // 1. CONFIGURACIÓN DEL CORREO PARA EL SOLICITANTE
  // =========================================================================

  var asuntoSolicitante = `Registro número ${registro}`;

// ==========================================
// AVISO POR REGISTRO FUERA DE HORARIO
// ==========================================

var avisoHorarioHtml = "";
var avisoHorarioTexto = "";

if (fueraHorarioAtencion) {

  avisoHorarioHtml = `
    <div style="
      background-color: #FFF3CD;
      border: 2px solid #E0A800;
      border-left: 8px solid #D99A00;
      border-radius: 6px;
      padding: 20px;
      margin: 25px 0;
      color: #664D03;
      font-family: Arial, Helvetica, sans-serif;
      line-height: 1.6;
    ">

      <div style="
        font-size: 17px;
        font-weight: bold;
        text-transform: uppercase;
        margin-bottom: 10px;
      ">
        ⚠️ IMPORTANTE: SOLICITUD RECIBIDA FUERA DEL HORARIO DE ATENCIÓN
      </div>

      <div style="font-size: 15px;">

        El horario de atención del Área de Contratación es de
        <strong>lunes a viernes, de 8:00 a. m. a 4:00 p. m.</strong>

        <br><br>

        Debido a que su solicitud fue registrada después del horario
        establecido, se informa que su trámite será atendido
        <strong>el siguiente día hábil</strong>, dentro del horario
        institucional de atención.

      </div>

    </div>
  `;

  avisoHorarioTexto = `
IMPORTANTE: SOLICITUD RECIBIDA FUERA DEL HORARIO DE ATENCIÓN

El horario de atención del Área de Contratación es de lunes a viernes,
de 8:00 a. m. a 4:00 p. m.

Debido a que su solicitud fue registrada después del horario establecido,
su trámite será atendido el siguiente día hábil, dentro del horario
institucional de atención.

`;
}











  var emailPlanoSolicitante = `
Hola ${nombre},

Has registrado correctamente tu solicitud.

Tu número de registro es: ${registro}

Dependencia: ${dependencia}
Proveedor: ${proveedor}
Fecha de radicación: ${fechaRadicacion}

Para cualquier información relacionada con la contratación, puedes comunicarte con la Unidad Administrativa - Área de Contratación.

Correo de contratación:
contratacionfo_bog@unal.edu.co

Gracias por utilizar este medio para registrar tu solicitud.

Atentamente,

Unidad Administrativa
Área de Contratación
`;

  var emailHtmlSolicitante = `
<!DOCTYPE html>
<html>

<head>
  <meta charset="UTF-8">

  <style>

    /* =====================================================
       CONFIGURACIÓN GENERAL
       ===================================================== */

    body {
      margin: 0;
      padding: 0;
      background-color: #f5f4f6;
      font-family: Arial, Helvetica, sans-serif;
      color: #333333;
    }

    .container {
      max-width: 650px;
      margin: 30px auto;
      background-color: #ffffff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }


    /* =====================================================
       LOGO
       ===================================================== */

    .logo-area {
      background-color: #f8f6fa;
      padding: 20px 30px 18px 30px;
      text-align: left;
      border-bottom: 1px solid #e4e0e7;
    }

    .logo {
      display: block;
      width: 280px;
      max-width: 100%;
      height: auto;
    }


    /* =====================================================
       ENCABEZADO
       ===================================================== */

    .header {
      background-color: #2F6849;
      color: #ffffff;
      padding: 20px 30px;
    }

    .header-title {
      margin: 0;
      font-size: 21px;
      font-weight: bold;
    }

    .header-subtitle {
      margin: 6px 0 0 0;
      font-size: 14px;
      color: #e9f1ec;
    }

    .header-line {
      width: 55px;
      height: 3px;
      background-color: #B8D5C1;
      margin-top: 14px;
    }


    /* =====================================================
       CONTENIDO
       ===================================================== */

    .content {
      padding: 30px;
    }

    .greeting {
      font-size: 16px;
      line-height: 1.6;
      margin-bottom: 20px;
    }


    /* =====================================================
       RADICADO
       ===================================================== */

    .radicado {
      background-color: #f1f6f3;
      border-left: 5px solid #2F6849;
      padding: 16px 18px;
      margin: 20px 0 25px 0;
      border-radius: 4px;
    }

    .radicado-label {
      font-size: 13px;
      color: #4d4d4d;
      margin-bottom: 5px;
    }

    .radicado-number {
      font-size: 21px;
      font-weight: bold;
      color: #2F6849;
    }


    /* =====================================================
       TÍTULOS
       ===================================================== */

    .section-title {
      font-size: 16px;
      font-weight: bold;
      color: #2F6849;
      margin: 25px 0 12px 0;
    }


    /* =====================================================
       TABLA
       ===================================================== */

    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }

    td {
      padding: 11px 12px;
      border-bottom: 1px solid #e5e5e5;
      font-size: 14px;
      vertical-align: top;
    }

    td.label {
      width: 38%;
      font-weight: bold;
      color: #2F6849;
      background-color: #f5f8f6;
    }

    td.value {
      color: #444444;
    }


    /* =====================================================
       CUADRO DE INFORMACIÓN
       ===================================================== */

    .info-box {
      background-color: #f1f6f3;
      border-left: 4px solid #2F6849;
      padding: 15px 18px;
      margin-top: 25px;
      line-height: 1.6;
      font-size: 14px;
    }


    /* =====================================================
       CIERRE
       ===================================================== */

    .closing {
      margin-top: 25px;
      font-size: 14px;
      line-height: 1.6;
    }

    .email-contact {
      margin-top: 12px;
      padding: 12px 15px;
      background-color: #f1f6f3;
      border-radius: 4px;
      color: #2F6849;
      font-weight: bold;
    }


    /* =====================================================
       PIE DE PÁGINA
       ===================================================== */

    .footer {
      background-color: #2F6849;
      color: #ffffff;
      text-align: center;
      padding: 18px 25px;
      font-size: 12px;
      line-height: 1.5;
    }

  </style>

</head>


<body>

  <div class="container">


    <!-- =================================================
         LOGO INSTITUCIONAL
         ================================================= -->

    <div class="logo-area">

      <img
        src="cid:logoUnal"
        alt="Universidad Nacional de Colombia"
        class="logo"
      >

    </div>


    <!-- =================================================
         ENCABEZADO
         ================================================= -->

    <div class="header">

      <h1 class="header-title">
        Unidad Administrativa
      </h1>

      <p class="header-subtitle">
        Facultad de Odontología - Área de Contratación
      </p>

      <div class="header-line"></div>

    </div>


    <!-- =================================================
         CONTENIDO
         ================================================= -->

    <div class="content">

      <p class="greeting">
        Hola <strong>${nombreHtml}</strong>,
      </p>

      ${avisoHorarioHtml}

      <p class="greeting">

        Hemos recibido correctamente tu solicitud.
        A continuación, encontrarás el número de registro
        y el resumen de la información asociada.

      </p>


      <!-- RADICADO -->

      <div class="radicado">

        <div class="radicado-label">
          Número de registro
        </div>

        <div class="radicado-number">
          ${registroHtml}
        </div>

      </div>


      <!-- RESUMEN -->

      <div class="section-title">
        Resumen de la solicitud
      </div>


      <table>

        <tr>

          <td class="label">
            Dependencia
          </td>

          <td class="value">
            ${dependenciaHtml}
          </td>

        </tr>


        <tr>

          <td class="label">
            Proveedor
          </td>

          <td class="value">
            ${proveedorHtml}
          </td>

        </tr>


        <tr>

          <td class="label">
            Fecha de radicación
          </td>

          <td class="value">
            ${fechaHtml}
          </td>

        </tr>

      </table>


      <!-- INFORMACIÓN -->

      <div class="info-box">

        La solicitud ha sido registrada correctamente
        y su número de registro es
        <strong>${registroHtml}</strong>.

        Conserva este número para futuras consultas
        relacionadas con el trámite.

      </div>


      <!-- CIERRE -->

      <div class="closing">

        <p>

          Para cualquier información relacionada con el
          proceso de contratación, puedes comunicarte
          con el Área de Contratación.

        </p>


        <div class="email-contact">

          Correo de contratación:<br>

          contratacionfo_bog@unal.edu.co

        </div>


        <p>

          Atentamente,<br>

          <strong>Unidad Administrativa</strong><br>

          Área de Contratación

        </p>

      </div>

    </div>


    <!-- =================================================
         PIE
         ================================================= -->

    <div class="footer">

      Facultad de Odontología<br>

      Universidad Nacional de Colombia

    </div>


  </div>

</body>

</html>
`;

  var optsSolicitante = {
    name: "Unidad Administrativa Facultad de Odontología - Área de Contratación",
    htmlBody: emailHtmlSolicitante,
    inlineImages: { logoUnal: logo }
  };

  // =========================================================================
  // 2. CONFIGURACIÓN DEL CORREO PARA EL ÁREA DE CONTRATACIÓN (INTERNO)
  // =========================================================================

  var asuntoContratacion = `[NUEVA SOLICITUD] Radicado ${registro} - ${dependencia}`;

  var emailPlanoContratacion = `
Estimado Equipo de Contratación,

Se ha registrado una nueva solicitud a través del formulario.

DETALLES DEL REGISTRO:
----------------------------------------
Número de Registro: ${registro}
Solicitante: ${nombre}
Correo del Solicitante: ${email}
Dependencia: ${dependencia}
Proveedor: ${proveedor}
Fecha de Radicación: ${fechaRadicacion}

Por favor, realizar la revisión y gestión correspondiente en la hoja "SEGUIMIENTO 2026".

Atentamente,
Sistema de Notificaciones Automáticas
${avisoHorarioTexto}
`;

  var emailHtmlContratacion = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { margin: 0; padding: 0; background-color: #f3f5f3; font-family: Arial, Helvetica, sans-serif; color: #333333; }
    .container { max-width: 650px; margin: 30px auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .logo-area { background-color: #ffffff; padding: 22px 30px 18px 30px; text-align: left; border-bottom: 1px solid #e6e6e6; }
    .logo { display: block; width: 210px; max-width: 100%; height: auto; }
    .header { background-color: #0F3B23; color: #ffffff; padding: 20px 30px; }
    .header-title { margin: 0; font-size: 21px; font-weight: bold; }
    .header-subtitle { margin: 6px 0 0 0; font-size: 14px; color: #cbe3d3; }
    .header-line { width: 55px; height: 3px; background-color: #9BCB9B; margin-top: 14px; }
    .content { padding: 30px; }
    .greeting { font-size: 16px; line-height: 1.6; margin-bottom: 20px; }
    .radicado { background-color: #eef6f0; border-left: 5px solid #185C37; padding: 16px 18px; margin: 20px 0 25px 0; border-radius: 4px; }
    .radicado-label { font-size: 13px; color: #4d4d4d; margin-bottom: 5px; }
    .radicado-number { font-size: 21px; font-weight: bold; color: #0F3B23; }
    .section-title { font-size: 16px; font-weight: bold; color: #185C37; margin: 25px 0 12px 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    td { padding: 11px 12px; border-bottom: 1px solid #e5e5e5; font-size: 14px; vertical-align: top; }
    td.label { width: 38%; font-weight: bold; color: #185C37; background-color: #f3f8f4; }
    td.value { color: #444444; }
    .info-box { background-color: #fff9e6; border-left: 4px solid #f0a500; padding: 15px 18px; margin-top: 25px; line-height: 1.6; font-size: 14px; color: #554000; }
    .footer { background-color: #0F3B23; color: #ffffff; text-align: center; padding: 18px 25px; font-size: 12px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo-area">
      <img src="cid:logoUnal" alt="Universidad Nacional de Colombia" class="logo">
    </div>
    <div class="header">
      <h1 class="header-title">Nueva Solicitud Registrada</h1>
      <p class="header-subtitle">Notificación Interna - Área de Contratación</p>
      <div class="header-line"></div>
    </div>
    <div class="content">
      <p class="greeting">Estimado equipo de Contratación,</p>
      <p class="greeting">
        Se ha recibido una nueva solicitud a través del formulario de radicación. A continuación, se detallan los datos del trámite y del solicitante:
      </p>

      ${avisoHorarioHtml}

      <div class="radicado">
        <div class="radicado-label">Número de Registro Asignado</div>
        <div class="radicado-number">${registroHtml}</div>
      </div>

      <div class="section-title">Detalles de la Solicitud</div>
      <table>
        <tr><td class="label">Solicitante</td><td class="value">${nombreHtml}</td></tr>
        <tr><td class="label">Correo del Solicitante</td><td class="value"><a href="mailto:${emailHtml}">${emailHtml}</a></td></tr>
        <tr><td class="label">Dependencia</td><td class="value">${dependenciaHtml}</td></tr>
        <tr><td class="label">Proveedor</td><td class="value">${proveedorHtml}</td></tr>
        <tr><td class="label">Fecha de Radicación</td><td class="value">${fechaHtml}</td></tr>
      </table>

      <div class="info-box">
        <strong>Acción requerida:</strong> El registro ya ha sido vinculado en la hoja de cálculo <strong>SEGUIMIENTO 2026</strong>. Por favor, verificar la información y continuar con el trámite correspondiente.
      </div>
    </div>
    <div class="footer">
      Sistema de Gestión de Contratación<br>Facultad de Odontología - Universidad Nacional de Colombia
    </div>
  </div>
</body>
</html>
`;

  var optsContratacion = {
    name: "Sistema de Radicación - Contratación FO",
    htmlBody: emailHtmlContratacion,
    inlineImages: { logoUnal: logo }
  };


  // ==========================================
  // ENVÍO DE CORREOS
  // ==========================================

  // 1. Envío al solicitante
  MailApp.sendEmail(
    esPruebaVisual ? "aargoti@unal.edu.co" : email,
    esPruebaVisual ? "[PRUEBA VISUAL] " + asuntoSolicitante : asuntoSolicitante,
    emailPlanoSolicitante,
    optsSolicitante
  );

  // 2. Envío al equipo interno de Contratación
  MailApp.sendEmail(
    esPruebaVisual ? "aargoti@unal.edu.co" : "contratacionfo_bog@unal.edu.co",
    esPruebaVisual ? "[PRUEBA VISUAL INTERNA] " + asuntoContratacion : asuntoContratacion,
    emailPlanoContratacion,
    optsContratacion
  );
}



/**
 * PRUEBA VISUAL SEGURA.
 * Envía los dos correos de prueba únicamente a aargoti@unal.edu.co.
 * Usa las mismas plantillas HTML de producción y simula un sábado.
 * No genera radicado real ni lee/escribe hojas de cálculo.
 */
function probarPlantillasVisualesContratacion() {
  var eventoFicticio = {
    values: [
      "14/11/2026 10:30:00",          // Marca temporal ficticia
      "aargoti@unal.edu.co",         // Destinatario de prueba
      "", "", "",                  // Campos intermedios
      "Andrés Mauricio Argoti Hernández"
    ]
  };

  notificarOnFormSubmit(eventoFicticio, {
    modo: "VISUAL",
    fechaSimulada: "2026-11-14T10:30:00-05:00" // Sábado
  });

  Logger.log("Prueba visual enviada. Ambos mensajes se enviaron únicamente a aargoti@unal.edu.co.");
}



function notificarOnFormSubmitOLD(e) {

  // ==========================================
  // DATOS BÁSICOS DEL FORMULARIO
  // ==========================================

  var email = e.values[1];
  var nombre = e.values[5];

  // ==========================================
  // GENERAR RADICADO
  // ==========================================

  var registro = agregarFolioRegistro(e);

  // ==========================================
  // DAR TIEMPO A LA FÓRMULA DE SEGUIMIENTO
  // ==========================================

  Utilities.sleep(500);

  var datosSeguimiento = buscarRadicado_(registro);

  // Segundo intento si la fórmula todavía
  // no ha actualizado el radicado.
  if (!datosSeguimiento) {

    Utilities.sleep(500);

    datosSeguimiento = buscarRadicado_(registro);
  }

  // ==========================================
  // VALIDAR INFORMACIÓN
  // ==========================================

  if (!datosSeguimiento) {

    throw new Error(
      'No se encontró el radicado "' +
      registro +
      '" en la hoja "SEGUIMIENTO 2026" después de dos intentos.'
    );
  }

  // ==========================================
  // DATOS DE SEGUIMIENTO 2026
  // ==========================================

  var proveedor = datosSeguimiento.proveedor;
  var dependencia = datosSeguimiento.dependencia;
  var fechaRadicacion = datosSeguimiento.fechaRadicacion;

  // ==========================================
  // FORMATO DE FECHA
  // ==========================================

  if (fechaRadicacion instanceof Date) {

    fechaRadicacion = Utilities.formatDate(
      fechaRadicacion,
      Session.getScriptTimeZone(),
      "dd/MM/yyyy"
    );

  } else if (fechaRadicacion) {

    fechaRadicacion = fechaRadicacion.toString();

  } else {

    fechaRadicacion = "";
  }

  // ==========================================
  // ESCAPAR CONTENIDO PARA HTML
  // ==========================================

  function escapeHtml(texto) {

    return String(texto || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  var nombreHtml = escapeHtml(nombre);
  var dependenciaHtml = escapeHtml(dependencia);
  var proveedorHtml = escapeHtml(proveedor);
  var fechaHtml = escapeHtml(fechaRadicacion);
  var registroHtml = escapeHtml(registro);

  // ==========================================
  // ASUNTO
  // ==========================================

  var asunto = `Registro número ${registro}`;

  // ==========================================
  // CORREO EN TEXTO PLANO
  // ==========================================

  var email_plano = `
Hola ${nombre},

Has registrado correctamente tu solicitud.

Tu número de registro es: ${registro}

Dependencia: ${dependencia}
Proveedor: ${proveedor}
Fecha de radicación: ${fechaRadicacion}

Para cualquier información relacionada con la contratación, puedes comunicarte con la Unidad Administrativa - Área de Contratación.

Correo de contratación:
contratacionfo_bog@unal.edu.co

Gracias por utilizar este medio para registrar tu solicitud.

Atentamente,

Unidad Administrativa
Área de Contratación
`;

  // ==========================================
  // OBTENER LOGO
  // ==========================================

  var archivoLogo = DriveApp.getFileById(
    LOGO_UNAL_FILE_ID
  );

  var logo = archivoLogo.getBlob();

  // ==========================================
  // CORREO HTML
  // ==========================================

  var email_html = `
<!DOCTYPE html>
<html>
<head>

  <meta charset="UTF-8">

  <style>

    body {
      margin: 0;
      padding: 0;
      background-color: #f3f5f3;
      font-family: Arial, Helvetica, sans-serif;
      color: #333333;
    }

    .container {
      max-width: 650px;
      margin: 30px auto;
      background-color: #ffffff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }

    /* =====================================
       LOGO INSTITUCIONAL
       ===================================== */

    .logo-area {
      background-color: #ffffff;
      padding: 22px 30px 18px 30px;
      text-align: left;
      border-bottom: 1px solid #e6e6e6;
    }

  .logo-box {
  background-color: #ffffff;
  padding: 10px 12px;
  border-radius: 6px;
  display: inline-block;
}

.logo {
  display: block;
  width: 210px;
  max-width: 100%;
  height: auto;
}

    /* =====================================
       ENCABEZADO
       ===================================== */

    .header {
      background-color: #185C37;
      color: #ffffff;
      padding: 20px 30px;
    }

    .header-title {
      margin: 0;
      font-size: 21px;
      font-weight: bold;
    }

    .header-subtitle {
      margin: 6px 0 0 0;
      font-size: 14px;
      color: #e5f1e9;
    }

    .header-line {
      width: 55px;
      height: 3px;
      background-color: #9BCB9B;
      margin-top: 14px;
    }

    /* =====================================
       CONTENIDO
       ===================================== */

    .content {
      padding: 30px;
    }

    .greeting {
      font-size: 16px;
      line-height: 1.6;
      margin-bottom: 20px;
    }

    /* =====================================
       RADICADO
       ===================================== */

    .radicado {
      background-color: #eef6f0;
      border-left: 5px solid #2E7D4F;
      padding: 16px 18px;
      margin: 20px 0 25px 0;
      border-radius: 4px;
    }

    .radicado-label {
      font-size: 13px;
      color: #4d4d4d;
      margin-bottom: 5px;
    }

    .radicado-number {
      font-size: 21px;
      font-weight: bold;
      color: #185C37;
    }

    /* =====================================
       TÍTULOS
       ===================================== */

    .section-title {
      font-size: 16px;
      font-weight: bold;
      color: #185C37;
      margin: 25px 0 12px 0;
    }

    /* =====================================
       TABLA
       ===================================== */

    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }

    td {
      padding: 11px 12px;
      border-bottom: 1px solid #e5e5e5;
      font-size: 14px;
      vertical-align: top;
    }

    td.label {
      width: 38%;
      font-weight: bold;
      color: #185C37;
      background-color: #f3f8f4;
    }

    td.value {
      color: #444444;
    }

    /* =====================================
       INFORMACIÓN
       ===================================== */

    .info-box {
      background-color: #f3f8f4;
      border-left: 4px solid #2E7D4F;
      padding: 15px 18px;
      margin-top: 25px;
      line-height: 1.6;
      font-size: 14px;
    }

    /* =====================================
       CIERRE
       ===================================== */

    .closing {
      margin-top: 25px;
      font-size: 14px;
      line-height: 1.6;
    }

    .email-contact {
      margin-top: 12px;
      padding: 12px 15px;
      background-color: #eef6f0;
      border-radius: 4px;
      color: #185C37;
      font-weight: bold;
    }

    /* =====================================
       PIE
       ===================================== */

    .footer {
      background-color: #185C37;
      color: #ffffff;
      text-align: center;
      padding: 18px 25px;
      font-size: 12px;
      line-height: 1.5;
    }

  </style>

</head>

<body>

  <div class="container">

    <!-- ==================================
         LOGO UNIVERSIDAD NACIONAL
         ================================== -->

    <div class="logo-area">

      <img
        src="cid:logoUnal"
        alt="Universidad Nacional de Colombia"
        class="logo"
      >

    </div>

    <!-- ==================================
         ENCABEZADO
         ================================== -->

    <div class="header">

      <h1 class="header-title">
        Unidad Administrativa
      </h1>

      <p class="header-subtitle">
        Facultad de Odontología - Área de Contratación
      </p>

      <div class="header-line"></div>

    </div>

    <!-- ==================================
         CONTENIDO
         ================================== -->

    <div class="content">

      <p class="greeting">
        Hola <strong>${nombreHtml}</strong>,
      </p>

      <p class="greeting">
        Hemos recibido correctamente tu solicitud.
        A continuación, encontrarás el número de registro y
        el resumen de la información asociada.
      </p>

      <!-- RADICADO -->

      <div class="radicado">

        <div class="radicado-label">
          Número de registro
        </div>

        <div class="radicado-number">
          ${registroHtml}
        </div>

      </div>

      <!-- RESUMEN -->

      <div class="section-title">
        Resumen de la solicitud
      </div>

      <table>

        <tr>

          <td class="label">
            Dependencia
          </td>

          <td class="value">
            ${dependenciaHtml}
          </td>

        </tr>

        <tr>

          <td class="label">
            Proveedor
          </td>

          <td class="value">
            ${proveedorHtml}
          </td>

        </tr>

        <tr>

          <td class="label">
            Fecha de radicación
          </td>

          <td class="value">
            ${fechaHtml}
          </td>

        </tr>

      </table>

      <!-- INFORMACIÓN -->

      <div class="info-box">

        La solicitud ha sido registrada correctamente y su número de
        registro es <strong>${registroHtml}</strong>.

        Conserva este número para futuras consultas relacionadas
        con el trámite.

      </div>

      <!-- CIERRE -->

      <div class="closing">

        <p>
          Para cualquier información relacionada con el proceso de
          contratación o para realizar consultas sobre el trámite,
          puedes comunicarte con la Unidad Administrativa -
          Área de Contratación.
        </p>

        <div class="email-contact">

          Correo de contratación:
          <br>

          contratacionfo_bog@unal.edu.co

        </div>

        <p>
          Gracias por utilizar este medio para registrar tu solicitud.
        </p>

        <p>

          Atentamente,<br>

          <strong>Unidad Administrativa</strong><br>

          Área de Contratación

        </p>

      </div>

    </div>

    <!-- ==================================
         PIE
         ================================== -->

    <div class="footer">

      Facultad de Odontología<br>
      Universidad Nacional de Colombia

    </div>

  </div>

</body>
</html>
`;

  // ==========================================
  // OPCIONES DEL CORREO
  // ==========================================

  var optsAvanzadas = {

    name:
      "Unidad Administrativa Facultad de Odontología - Área de Contratación",

    htmlBody: email_html,

    inlineImages: {
      logoUnal: logo
    }

  };

  // ==========================================
  // ENVÍO AL SOLICITANTE
  // ==========================================

  MailApp.sendEmail(
    email,
    asunto,
    email_plano,
    optsAvanzadas
  );

  // ==========================================
  // ENVÍO A CONTRATACIÓN
  // ==========================================

  MailApp.sendEmail(
    "contratacionfo_bog@unal.edu.co",
    asunto,
    email_plano,
    optsAvanzadas
  );
}


// ==========================================================
// BUSCAR RADICADO EN "SEGUIMIENTO 2026"
// ==========================================================

function buscarRadicado_(registro) {

  var hojaSeguimiento = SpreadsheetApp
    .getActiveSpreadsheet()
    .getSheetByName("SEGUIMIENTO 2026");

  if (!hojaSeguimiento) {
    throw new Error(
      'No se encontró la hoja "SEGUIMIENTO 2026".'
    );
  }

  var ultimaFila = hojaSeguimiento.getLastRow();

  if (ultimaFila < 2) {
    return null;
  }

  /*
   * Columnas de SEGUIMIENTO 2026:
   * A = Radicado
   * B = Proveedor
   * C = Fecha de radicación
   * G = Tipo de documento
   * K = Dependencia o área que se mostrará en el correo
   */

  var datos = hojaSeguimiento
    .getRange(2, 1, ultimaFila - 1, 11)
    .getDisplayValues();

  for (var i = 0; i < datos.length; i++) {

    var radicado = datos[i][0];

    if (
      radicado &&
      radicado.toString().trim() ===
      registro.toString().trim()
    ) {

      return {
        proveedor: datos[i][1],          // B
        fechaRadicacion: datos[i][2],    // C
        tipoDocumento: datos[i][6],      // G
        dependencia: datos[i][10]        // K
      };

    }
  }

  return null;
}


// ==========================================================
// GENERAR FOLIO / RADICADO
// ==========================================================

function agregarFolioRegistro(e) {

  var hoja = e.range.getSheet();
  var renglon = e.range.getRow();

  var columnaRadicado = 30; // AE

  // Leer radicados existentes
  var datos = hoja
    .getRange(
      2,
      columnaRadicado,
      hoja.getLastRow()
    )
    .getValues();

  var ultimoNumero = 0;

  datos.forEach(function(fila) {

    if (fila[0]) {

      var match = fila[0]
        .toString()
        .match(/(\d+)$/);

      if (match) {

        var num = parseInt(
          match[1],
          10
        );

        if (num > ultimoNumero) {
          ultimoNumero = num;
        }
      }
    }
  });

  var siguiente = ultimoNumero + 1;

  var folioRegistro =
    `UNAL_BOG_2026_FO_${Utilities.formatString(
      "%04d",
      siguiente
    )}`;

  // Escribir en la fila correcta
  hoja
    .getRange(
      renglon,
      columnaRadicado
    )
    .setValue(folioRegistro);

  // Forzar actualización de la hoja
  // antes de consultar SEGUIMIENTO 2026.
  SpreadsheetApp.flush();

  return folioRegistro;
}


function pruebaCorreoContratacion() {

  // ==========================================
  // RADICADO EXISTENTE PARA LA PRUEBA
  // ==========================================

  var registro = "UNAL_BOG_2026_FO_0364";

  // ==========================================
  // CORREO DE PRUEBA
  // ==========================================

  var correoPrueba = Session.getActiveUser().getEmail();

  if (!correoPrueba) {
    throw new Error(
      "No fue posible identificar el correo de la cuenta que ejecuta la prueba. " +
      "Puedes reemplazar correoPrueba manualmente por tu correo."
    );
  }

  // ==========================================
  // BUSCAR INFORMACIÓN EN SEGUIMIENTO 2026
  // ==========================================

  var datosSeguimiento = buscarRadicado_(registro);

  if (!datosSeguimiento) {
    throw new Error(
      'No se encontró el radicado "' +
      registro +
      '" en la hoja "SEGUIMIENTO 2026".'
    );
  }

  var proveedor = datosSeguimiento.proveedor;
  var dependencia = datosSeguimiento.dependencia;
  var fechaRadicacion = datosSeguimiento.fechaRadicacion;

  // ==========================================
  // FORMATO DE FECHA
  // ==========================================

  if (fechaRadicacion instanceof Date) {

    fechaRadicacion = Utilities.formatDate(
      fechaRadicacion,
      Session.getScriptTimeZone(),
      "dd/MM/yyyy"
    );

  } else {

    fechaRadicacion = fechaRadicacion.toString();
  }

  // ==========================================
  // DATOS SIMULADOS DEL SOLICITANTE
  // ==========================================

  var nombre = "PRUEBA";

  // ==========================================
  // ASUNTO
  // ==========================================

  var asunto = `Registro número ${registro}`;

  // ==========================================
  // TEXTO PLANO
  // ==========================================

  var email_plano = `
Hola ${nombre},

Has registrado correctamente tu solicitud.

Tu número de registro es: ${registro}

Dependencia: ${dependencia}
Proveedor: ${proveedor}
Fecha de radicación: ${fechaRadicacion}

Para cualquier información relacionada con la contratación, puedes comunicarte con la Unidad Administrativa - Área de Contratación.

Correo de contratación:
contratacionfo_bog@unal.edu.co

Gracias por utilizar este medio para registrar tu solicitud.

Atentamente,

Unidad Administrativa
Área de Contratación
`;

  // ==========================================
  // HTML
  // ==========================================

  var email_html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">

  <style>

    body {
      margin: 0;
      padding: 0;
      background-color: #f4f6f8;
      font-family: Arial, Helvetica, sans-serif;
      color: #333333;
    }

    .container {
      max-width: 650px;
      margin: 30px auto;
      background-color: #ffffff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }

    .header {
      background-color: #122C4D;
      color: #ffffff;
      padding: 24px 30px;
    }

    .header-title {
      margin: 0;
      font-size: 22px;
      font-weight: bold;
    }

    .header-subtitle {
      margin: 6px 0 0 0;
      font-size: 14px;
      color: #dbe5ef;
    }

    .content {
      padding: 30px;
    }

    .greeting {
      font-size: 16px;
      line-height: 1.6;
      margin-bottom: 20px;
    }

    .radicado {
      background-color: #eaf4fb;
      border-left: 5px solid #2678BF;
      padding: 16px 18px;
      margin: 20px 0 25px 0;
      border-radius: 4px;
    }

    .radicado-label {
      font-size: 13px;
      color: #4d4d4d;
      margin-bottom: 5px;
    }

    .radicado-number {
      font-size: 21px;
      font-weight: bold;
      color: #122C4D;
    }

    .section-title {
      font-size: 16px;
      font-weight: bold;
      color: #122C4D;
      margin: 25px 0 12px 0;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }

    td {
      padding: 11px 12px;
      border-bottom: 1px solid #e5e5e5;
      font-size: 14px;
      vertical-align: top;
    }

    td.label {
      width: 38%;
      font-weight: bold;
      color: #122C4D;
      background-color: #f8fafc;
    }

    td.value {
      color: #444444;
    }

    .info-box {
      background-color: #f5f7f9;
      border-left: 4px solid #2678BF;
      padding: 15px 18px;
      margin-top: 25px;
      line-height: 1.6;
      font-size: 14px;
    }

    .closing {
      margin-top: 25px;
      font-size: 14px;
      line-height: 1.6;
    }

    .email-contact {
      margin-top: 12px;
      padding: 12px 15px;
      background-color: #eef5fa;
      border-radius: 4px;
      color: #122C4D;
      font-weight: bold;
    }

    .footer {
      background-color: #4D4D4D;
      color: #ffffff;
      text-align: center;
      padding: 18px 25px;
      font-size: 12px;
      line-height: 1.5;
    }

  </style>
</head>

<body>

  <div class="container">

    <div class="header">

      <h1 class="header-title">
        Unidad Administrativa
      </h1>

      <p class="header-subtitle">
        Facultad de Odontología - Área de Contratación
      </p>

    </div>

    <div class="content">

      <p class="greeting">
        Hola <strong>${nombre}</strong>,
      </p>

      <p class="greeting">
        Hemos recibido correctamente tu solicitud.
        A continuación, encontrarás el número de registro y
        el resumen de la información asociada.
      </p>

      <div class="radicado">

        <div class="radicado-label">
          Número de registro
        </div>

        <div class="radicado-number">
          ${registro}
        </div>

      </div>

      <div class="section-title">
        Resumen de la solicitud
      </div>

      <table>

        <tr>
          <td class="label">
            Dependencia
          </td>

          <td class="value">
            ${dependencia}
          </td>
        </tr>

        <tr>
          <td class="label">
            Proveedor
          </td>

          <td class="value">
            ${proveedor}
          </td>
        </tr>

        <tr>
          <td class="label">
            Fecha de radicación
          </td>

          <td class="value">
            ${fechaRadicacion}
          </td>
        </tr>

      </table>

      <div class="info-box">

        La solicitud ha sido registrada correctamente y su número de
        registro es <strong>${registro}</strong>.

        Conserva este número para futuras consultas relacionadas
        con el trámite.

      </div>

      <div class="closing">

        <p>
          Para cualquier información relacionada con el proceso de
          contratación o para realizar consultas sobre el trámite,
          puedes comunicarte con la Unidad Administrativa -
          Área de Contratación.
        </p>

        <div class="email-contact">

          Correo de contratación:
          <br>

          contratacionfo_bog@unal.edu.co

        </div>

        <p>
          Gracias por utilizar este medio para registrar tu solicitud.
        </p>

        <p>

          Atentamente,<br>

          <strong>Unidad Administrativa</strong><br>

          Área de Contratación

        </p>

      </div>

    </div>

    <div class="footer">

      Facultad de Odontología<br>
      Universidad Nacional de Colombia

    </div>

  </div>

</body>
</html>
`;

  // ==========================================
  // ENVÍO
  // ==========================================

  var opciones = {
    name: "Unidad Administrativa Facultad de Odontología - Área de Contratación",
    htmlBody: email_html
  };

  MailApp.sendEmail(
    correoPrueba,
    asunto,
    email_plano,
    opciones
  );

  Logger.log("Correo de prueba enviado a: " + correoPrueba);
  Logger.log("Radicado: " + registro);
  Logger.log("Proveedor: " + proveedor);
  Logger.log("Dependencia: " + dependencia);
  Logger.log("Fecha de radicación: " + fechaRadicacion);
}



// ==========================================================
// FUNCIÓN DE PRUEBA: ENVÍA AMBOS CORREOS A TU PROPIA CUENTA
// ==========================================================

function pruebaAmbosCorreos() {

  // 1. Radicado de prueba (asegúrate de que exista en tu hoja "SEGUIMIENTO 2026")
  var registro = "UNAL_BOG_2026_FO_0275";

  // 2. Tu correo activo para recibir ambas pruebas
  var correoPrueba = Session.getActiveUser().getEmail();

  if (!correoPrueba) {
    throw new Error(
      "No fue posible identificar el correo de la cuenta que ejecuta la prueba."
    );
  }

  // 3. Buscar datos en la hoja "SEGUIMIENTO 2026"
  var datosSeguimiento = buscarRadicado_(registro);

  // Si no encuentra el radicado, usa datos simulados de respaldo
  var proveedor = datosSeguimiento ? datosSeguimiento.proveedor : "PROVEEDOR EJEMPLO S.A.S.";
  var dependencia = datosSeguimiento ? datosSeguimiento.dependencia : "DEPARTAMENTO DE SALUD ORAL";
  var fechaRadicacion = datosSeguimiento ? datosSeguimiento.fechaRadicacion : new Date();

  // 4. Formato de fecha
  if (fechaRadicacion instanceof Date) {
    fechaRadicacion = Utilities.formatDate(
      fechaRadicacion,
      Session.getScriptTimeZone(),
      "dd/MM/yyyy"
    );
  } else if (fechaRadicacion) {
    fechaRadicacion = fechaRadicacion.toString();
  } else {
    fechaRadicacion = "";
  }

  // 5. Datos simulados del solicitante
  var nombre = "Usuario de Prueba";
  var emailSolicitante = "usuario.prueba@unal.edu.co";

  // Escapar HTML
  function escapeHtml(texto) {
    return String(texto || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  var nombreHtml = escapeHtml(nombre);
  var emailHtml = escapeHtml(emailSolicitante);
  var dependenciaHtml = escapeHtml(dependencia);
  var proveedorHtml = escapeHtml(proveedor);
  var fechaHtml = escapeHtml(fechaRadicacion);
  var registroHtml = escapeHtml(registro);

  // 6. Obtener Logo Institucional
  var archivoLogo = DriveApp.getFileById(LOGO_UNAL_FILE_ID);
  var logo = archivoLogo.getBlob();


  // =========================================================================
  // CORREO 1: VISTA SOLICITANTE
  // =========================================================================

  var asuntoSolicitante = `[PRUEBA SOLICITANTE] Registro número ${registro}`;

  var emailPlanoSolicitante = `Hola ${nombre},\nHas registrado correctamente tu solicitud.\nNúmero de registro: ${registro} ${avisoHorarioTexto}`;

  var emailHtmlSolicitante = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { margin: 0; padding: 0; background-color: #f3f5f3; font-family: Arial, Helvetica, sans-serif; color: #333333; }
    .container { max-width: 650px; margin: 30px auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .logo-area { background-color: #ffffff; padding: 22px 30px 18px 30px; text-align: left; border-bottom: 1px solid #e6e6e6; }
    .logo { display: block; width: 210px; max-width: 100%; height: auto; }
    .header { background-color: #185C37; color: #ffffff; padding: 20px 30px; }
    .header-title { margin: 0; font-size: 21px; font-weight: bold; }
    .header-subtitle { margin: 6px 0 0 0; font-size: 14px; color: #e5f1e9; }
    .header-line { width: 55px; height: 3px; background-color: #9BCB9B; margin-top: 14px; }
    .content { padding: 30px; }
    .greeting { font-size: 16px; line-height: 1.6; margin-bottom: 20px; }
    .radicado { background-color: #eef6f0; border-left: 5px solid #2E7D4F; padding: 16px 18px; margin: 20px 0 25px 0; border-radius: 4px; }
    .radicado-label { font-size: 13px; color: #4d4d4d; margin-bottom: 5px; }
    .radicado-number { font-size: 21px; font-weight: bold; color: #185C37; }
    .section-title { font-size: 16px; font-weight: bold; color: #185C37; margin: 25px 0 12px 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    td { padding: 11px 12px; border-bottom: 1px solid #e5e5e5; font-size: 14px; vertical-align: top; }
    td.label { width: 38%; font-weight: bold; color: #185C37; background-color: #f3f8f4; }
    td.value { color: #444444; }
    .info-box { background-color: #f3f8f4; border-left: 4px solid #2E7D4F; padding: 15px 18px; margin-top: 25px; line-height: 1.6; font-size: 14px; }
    .closing { margin-top: 25px; font-size: 14px; line-height: 1.6; }
    .email-contact { margin-top: 12px; padding: 12px 15px; background-color: #eef6f0; border-radius: 4px; color: #185C37; font-weight: bold; }
    .footer { background-color: #185C37; color: #ffffff; text-align: center; padding: 18px 25px; font-size: 12px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo-area"><img src="cid:logoUnal" alt="Universidad Nacional de Colombia" class="logo"></div>
    <div class="header">
      <h1 class="header-title">Unidad Administrativa</h1>
      <p class="header-subtitle">Facultad de Odontología - Área de Contratación</p>
      <div class="header-line"></div>
    </div>
    <div class="content">
    ${avisoHorarioHtml}
      <p class="greeting">Hola <strong>${nombreHtml}</strong>,</p>
      <p class="greeting">Hemos recibido correctamente tu solicitud. A continuación, encontrarás el número de registro y el resumen de la información asociada.</p>
      <div class="radicado">
        <div class="radicado-label">Número de registro</div>
        <div class="radicado-number">${registroHtml}</div>
      </div>
      <div class="section-title">Resumen de la solicitud</div>
      <table>
        <tr><td class="label">Dependencia</td><td class="value">${dependenciaHtml}</td></tr>
        <tr><td class="label">Proveedor</td><td class="value">${proveedorHtml}</td></tr>
        <tr><td class="label">Fecha de radicación</td><td class="value">${fechaHtml}</td></tr>
      </table>
      <div class="info-box">La solicitud ha sido registrada correctamente. Conserva este número para futuras consultas relacionadas con el trámite.</div>
      <div class="closing">
        <p>Para cualquier información relacionada con el proceso de contratación, puedes comunicarte con el Área de Contratación.</p>
        <div class="email-contact">Correo de contratación:<br>contratacionfo_bog@unal.edu.co</div>
        <p>Atentamente,<br><strong>Unidad Administrativa</strong><br>Área de Contratación</p>
      </div>
    </div>
    <div class="footer">Facultad de Odontología<br>Universidad Nacional de Colombia</div>
  </div>
</body>
</html>
`;


  // =========================================================================
  // CORREO 2: VISTA INTERNA (ÁREA DE CONTRATACIÓN)
  // =========================================================================

  var asuntoContratacion = `[PRUEBA INTERNA] [NUEVA SOLICITUD] Radicado ${registro} - ${dependencia}`;

  var emailPlanoContratacion = `Estimado Equipo de Contratación,\nSe ha registrado una nueva solicitud.\nRadicado: ${registro}\nSolicitante: ${nombre} (${emailSolicitante}) ${avisoHorarioTexto}` ;

  var emailHtmlContratacion = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { margin: 0; padding: 0; background-color: #f3f5f3; font-family: Arial, Helvetica, sans-serif; color: #333333; }
    .container { max-width: 650px; margin: 30px auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .logo-area { background-color: #ffffff; padding: 22px 30px 18px 30px; text-align: left; border-bottom: 1px solid #e6e6e6; }
    .logo { display: block; width: 210px; max-width: 100%; height: auto; }
    .header { background-color: #0F3B23; color: #ffffff; padding: 20px 30px; }
    .header-title { margin: 0; font-size: 21px; font-weight: bold; }
    .header-subtitle { margin: 6px 0 0 0; font-size: 14px; color: #cbe3d3; }
    .header-line { width: 55px; height: 3px; background-color: #9BCB9B; margin-top: 14px; }
    .content { padding: 30px; }
    .greeting { font-size: 16px; line-height: 1.6; margin-bottom: 20px; }
    .radicado { background-color: #eef6f0; border-left: 5px solid #185C37; padding: 16px 18px; margin: 20px 0 25px 0; border-radius: 4px; }
    .radicado-label { font-size: 13px; color: #4d4d4d; margin-bottom: 5px; }
    .radicado-number { font-size: 21px; font-weight: bold; color: #0F3B23; }
    .section-title { font-size: 16px; font-weight: bold; color: #185C37; margin: 25px 0 12px 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    td { padding: 11px 12px; border-bottom: 1px solid #e5e5e5; font-size: 14px; vertical-align: top; }
    td.label { width: 38%; font-weight: bold; color: #185C37; background-color: #f3f8f4; }
    td.value { color: #444444; }
    .info-box { background-color: #fff9e6; border-left: 4px solid #f0a500; padding: 15px 18px; margin-top: 25px; line-height: 1.6; font-size: 14px; color: #554000; }
    .footer { background-color: #0F3B23; color: #ffffff; text-align: center; padding: 18px 25px; font-size: 12px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo-area"><img src="cid:logoUnal" alt="Universidad Nacional de Colombia" class="logo"></div>
    <div class="header">
      <h1 class="header-title">Nueva Solicitud Registrada</h1>
      <p class="header-subtitle">Notificación Interna - Área de Contratación</p>
      <div class="header-line"></div>
    </div>
    <div class="content">
    ${avisoHorarioHtml}
      <p class="greeting">Estimado equipo de Contratación,</p>
      <p class="greeting">Se ha recibido una nueva solicitud a través del formulario de radicación. A continuación, se detallan los datos del trámite y del solicitante:</p>
      <div class="radicado">
        <div class="radicado-label">Número de Registro Asignado</div>
        <div class="radicado-number">${registroHtml}</div>
      </div>
      <div class="section-title">Detalles de la Solicitud</div>
      <table>
        <tr><td class="label">Solicitante</td><td class="value">${nombreHtml}</td></tr>
        <tr><td class="label">Correo del Solicitante</td><td class="value"><a href="mailto:${emailHtml}">${emailHtml}</a></td></tr>
        <tr><td class="label">Dependencia</td><td class="value">${dependenciaHtml}</td></tr>
        <tr><td class="label">Proveedor</td><td class="value">${proveedorHtml}</td></tr>
        <tr><td class="label">Fecha de Radicación</td><td class="value">${fechaHtml}</td></tr>
      </table>
      <div class="info-box">
        <strong>Acción requerida:</strong> El registro ya ha sido vinculado en la hoja de cálculo <strong>SEGUIMIENTO 2026</strong>. Por favor, verificar la información y continuar con el trámite correspondiente.
      </div>
    </div>
    <div class="footer">Sistema de Gestión de Contratación<br>Facultad de Odontología - Universidad Nacional de Colombia</div>
  </div>
</body>
</html>
`;


  // ==========================================
  // ENVÍO DE AMBOS CORREOS A TU BANDEJA DE ENTRADA
  // ==========================================

  // Envío 1: Correo del Solicitante
  MailApp.sendEmail(correoPrueba, asuntoSolicitante, emailPlanoSolicitante, {
    name: "Unidad Administrativa Facultad de Odontología - Área de Contratación",
    htmlBody: emailHtmlSolicitante,
    inlineImages: { logoUnal: logo }
  });

  // Envío 2: Correo del Área de Contratación
  MailApp.sendEmail(correoPrueba, asuntoContratacion, emailPlanoContratacion, {
    name: "Sistema de Radicación - Contratación FO",
    htmlBody: emailHtmlContratacion,
    inlineImages: { logoUnal: logo }
  });

  Logger.log("Pruebas de ambos correos enviadas exitosamente a: " + correoPrueba);
}
















function pruebaCorreoSolicitante0328() {

  // ==========================================================
  // CONFIGURACIÓN DE LA PRUEBA
  // ==========================================================

  var registro = "UNAL_BOG_2026_FO_0353";

  // ESCRIBE AQUÍ EL CORREO DONDE QUIERES RECIBIR LA PRUEBA
  var correoPrueba = "aargoti@unal.edu.co";


  // ==========================================================
  // BUSCAR DATOS DEL RADICADO REAL
  // ==========================================================

  var datosSeguimiento = buscarRadicado_(registro);

  if (!datosSeguimiento) {
    throw new Error(
      'No se encontró el radicado "' +
      registro +
      '" en la hoja "SEGUIMIENTO 2026".'
    );
  }

  var proveedor = datosSeguimiento.proveedor;
  var dependencia = datosSeguimiento.dependencia;
  var fechaRadicacion = datosSeguimiento.fechaRadicacion;


  // ==========================================================
  // NOMBRE PARA LA PRUEBA
  // ==========================================================

  var nombre = "Usuario de prueba";


  // ==========================================================
  // FORMATO DE FECHA
  // ==========================================================

  if (fechaRadicacion instanceof Date) {

    fechaRadicacion = Utilities.formatDate(
      fechaRadicacion,
      Session.getScriptTimeZone(),
      "dd/MM/yyyy"
    );

  } else if (fechaRadicacion) {

    fechaRadicacion = fechaRadicacion.toString();

  } else {

    fechaRadicacion = "";

  }


  // ==========================================================
  // ESCAPAR HTML
  // ==========================================================

  function escapeHtml(texto) {

    return String(texto || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  }


  var nombreHtml = escapeHtml(nombre);
  var dependenciaHtml = escapeHtml(dependencia);
  var proveedorHtml = escapeHtml(proveedor);
  var fechaHtml = escapeHtml(fechaRadicacion);
  var registroHtml = escapeHtml(registro);


  // ==========================================================
  // OBTENER LOGO INSTITUCIONAL
  // ==========================================================

  var archivoLogo = DriveApp.getFileById(LOGO_UNAL_FILE_ID);
  var logo = archivoLogo.getBlob();


  // ==========================================================
  // ASUNTO
  // ==========================================================

  var asunto =
    "[PRUEBA] Registro número " + registro;


  // ==========================================================
  // CORREO EN TEXTO PLANO
  // ==========================================================

  var email_plano =

    "Hola " + nombre + ",\n\n" +

    "Hemos recibido correctamente tu solicitud.\n\n" +

    "Número de registro: " + registro + "\n" +

    "Dependencia: " + dependencia + "\n" +

    "Proveedor: " + proveedor + "\n" +

    "Fecha de radicación: " + fechaRadicacion + "\n\n" +

    "Esta es una prueba del correo de notificación.\n\n" +

    "Atentamente,\n" +

    "Unidad Administrativa\n" +

    "Área de Contratación";


  // ==========================================================
  // CORREO HTML
  // ==========================================================

  var email_html = `

<!DOCTYPE html>
<html>

<head>

  <meta charset="UTF-8">

  <style>

    /* =====================================================
       CONFIGURACIÓN GENERAL
       ===================================================== */

    body {
      margin: 0;
      padding: 0;
      background-color: #f5f4f6;
      font-family: Arial, Helvetica, sans-serif;
      color: #333333;
    }

    .container {
      max-width: 650px;
      margin: 30px auto;
      background-color: #ffffff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }


    /* =====================================================
       LOGO INSTITUCIONAL
       ===================================================== */

    .logo-area {
      background-color: #f8f6fa;
      padding: 20px 30px 18px 30px;
      text-align: left;
      border-bottom: 1px solid #e4e0e7;
    }

    .logo {
      display: block;
      width: 280px;
      max-width: 100%;
      height: auto;
    }


    /* =====================================================
       ENCABEZADO
       ===================================================== */

    .header {
      background-color: #2F6849;
      color: #ffffff;
      padding: 20px 30px;
    }

    .header-title {
      margin: 0;
      font-size: 21px;
      font-weight: bold;
    }

    .header-subtitle {
      margin: 6px 0 0 0;
      font-size: 14px;
      color: #e9f1ec;
    }

    .header-line {
      width: 55px;
      height: 3px;
      background-color: #B8D5C1;
      margin-top: 14px;
    }


    /* =====================================================
       CONTENIDO
       ===================================================== */

    .content {
      padding: 30px;
    }

    .greeting {
      font-size: 16px;
      line-height: 1.6;
      margin-bottom: 20px;
    }


    /* =====================================================
       RADICADO
       ===================================================== */

    .radicado {
      background-color: #f1f6f3;
      border-left: 5px solid #2F6849;
      padding: 16px 18px;
      margin: 20px 0 25px 0;
      border-radius: 4px;
    }

    .radicado-label {
      font-size: 13px;
      color: #4d4d4d;
      margin-bottom: 5px;
    }

    .radicado-number {
      font-size: 21px;
      font-weight: bold;
      color: #2F6849;
    }


    /* =====================================================
       TÍTULO DE SECCIÓN
       ===================================================== */

    .section-title {
      font-size: 16px;
      font-weight: bold;
      color: #2F6849;
      margin: 25px 0 12px 0;
    }


    /* =====================================================
       TABLA
       ===================================================== */

    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }

    td {
      padding: 11px 12px;
      border-bottom: 1px solid #e5e5e5;
      font-size: 14px;
      vertical-align: top;
    }

    td.label {
      width: 38%;
      font-weight: bold;
      color: #2F6849;
      background-color: #f5f8f6;
    }

    td.value {
      color: #444444;
    }


    /* =====================================================
       CUADRO DE INFORMACIÓN
       ===================================================== */

    .info-box {
      background-color: #f1f6f3;
      border-left: 4px solid #2F6849;
      padding: 15px 18px;
      margin-top: 25px;
      line-height: 1.6;
      font-size: 14px;
    }


    /* =====================================================
       CIERRE
       ===================================================== */

    .closing {
      margin-top: 25px;
      font-size: 14px;
      line-height: 1.6;
    }

    .email-contact {
      margin-top: 12px;
      padding: 12px 15px;
      background-color: #f1f6f3;
      border-radius: 4px;
      color: #2F6849;
      font-weight: bold;
    }


    /* =====================================================
       PIE DE PÁGINA
       ===================================================== */

    .footer {
      background-color: #2F6849;
      color: #ffffff;
      text-align: center;
      padding: 18px 25px;
      font-size: 12px;
      line-height: 1.5;
    }

  </style>

</head>


<body>

  <div class="container">


    <!-- =================================================
         LOGO
         ================================================= -->

    <div class="logo-area">

      <img
        src="cid:logoUnal"
        alt="Universidad Nacional de Colombia"
        class="logo"
      >

    </div>


    <!-- =================================================
         ENCABEZADO
         ================================================= -->

    <div class="header">

      <h1 class="header-title">
        Unidad Administrativa
      </h1>

      <p class="header-subtitle">
        Facultad de Odontología - Área de Contratación
      </p>

      <div class="header-line"></div>

    </div>


    <!-- =================================================
         CONTENIDO
         ================================================= -->

    <div class="content">

      <p class="greeting">
        Hola <strong>${nombreHtml}</strong>,
      </p>

      <p class="greeting">

        Hemos recibido correctamente tu solicitud.
        A continuación, encontrarás el número de registro
        y el resumen de la información asociada.

      </p>


      <!-- RADICADO -->

      <div class="radicado">

        <div class="radicado-label">
          Número de registro
        </div>

        <div class="radicado-number">
          ${registroHtml}
        </div>

      </div>


      <!-- RESUMEN -->

      <div class="section-title">
        Resumen de la solicitud
      </div>


      <table>

        <tr>

          <td class="label">
            Dependencia
          </td>

          <td class="value">
            ${dependenciaHtml}
          </td>

        </tr>


        <tr>

          <td class="label">
            Proveedor
          </td>

          <td class="value">
            ${proveedorHtml}
          </td>

        </tr>


        <tr>

          <td class="label">
            Fecha de radicación
          </td>

          <td class="value">
            ${fechaHtml}
          </td>

        </tr>

      </table>


      <!-- INFORMACIÓN -->

      <div class="info-box">

        La solicitud ha sido registrada correctamente
        y su número de registro es
        <strong>${registroHtml}</strong>.

        Conserva este número para futuras consultas
        relacionadas con el trámite.

      </div>


      <!-- CIERRE -->

      <div class="closing">

        <p>

          Para cualquier información relacionada con el
          proceso de contratación, puedes comunicarte
          con el Área de Contratación.

        </p>


        <div class="email-contact">

          Correo de contratación:<br>

          contratacionfo_bog@unal.edu.co

        </div>


        <p>

          Atentamente,<br>

          <strong>Unidad Administrativa</strong><br>

          Área de Contratación

        </p>

      </div>

    </div>


    <!-- =================================================
         PIE
         ================================================= -->

    <div class="footer">

      Facultad de Odontología<br>

      Universidad Nacional de Colombia

    </div>


  </div>

</body>

</html>

`;


  // ==========================================================
  // OPCIONES DEL CORREO
  // ==========================================================

  var opciones = {

    name:
      "Unidad Administrativa Facultad de Odontología - Área de Contratación",

    htmlBody: email_html,

    inlineImages: {
      logoUnal: logo
    }

  };


  // ==========================================================
  // ENVÍO
  // ==========================================================

  MailApp.sendEmail(
    correoPrueba,
    asunto,
    email_plano,
    opciones
  );


  // ==========================================================
  // LOG
  // ==========================================================

  Logger.log(
    "Correo de prueba enviado a: " + correoPrueba
  );

  Logger.log(
    "Radicado: " + registro
  );

  Logger.log(
    "Proveedor: " + proveedor
  );

  Logger.log(
    "Dependencia: " + dependencia
  );

  Logger.log(
    "Fecha de radicación: " + fechaRadicacion
  );

}




function probarHorarioAtencion() {

  var zonaHoraria = "America/Bogota";

  var pruebas = [
    {
      nombre: "Prueba 1 - Antes del cierre",
      fecha: new Date("2026-11-13T15:30:00-05:00"),
      esperado: false
    },
    {
      nombre: "Prueba 2 - Exactamente a las 4 PM",
      fecha: new Date("2026-11-13T16:00:00-05:00"),
      esperado: true
    },
    {
      nombre: "Prueba 3 - Después del cierre",
      fecha: new Date("2026-11-13T17:30:00-05:00"),
      esperado: true
    }
  ];

  pruebas.forEach(function(prueba) {

    var hora = parseInt(
      Utilities.formatDate(prueba.fecha, zonaHoraria, "HH"),
      10
    );

    var minuto = parseInt(
      Utilities.formatDate(prueba.fecha, zonaHoraria, "mm"),
      10
    );

    var fueraHorario =
      hora > 16 ||
      (hora === 16 && minuto >= 0);

    Logger.log("--------------------------------");
    Logger.log(prueba.nombre);
    Logger.log("Hora simulada: " +
      Utilities.formatDate(prueba.fecha, zonaHoraria, "HH:mm"));
    Logger.log("Fuera de horario: " + fueraHorario);
    Logger.log("Resultado esperado: " + prueba.esperado);
    Logger.log("Prueba: " +
      (fueraHorario === prueba.esperado ? "CORRECTA" : "ERROR"));

  });

}



// ----------\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\------------------->










// // Video de cómo usar este código en https://www.youtube.com/watch?v=SONKbAv9SLw
// // NO EJECUTAR ESTE ARCHIVO DIRECTAMENTE, de hacerlo recibiremos el error:
// // "TypeError: Cannot read property 'values' of undefined
// // SE EJECUTA AUTOMÁTICAMENTE AL RECIBIR UNA RESPUESTA DEL FORMULARIO

// function notificarOnFormSubmit(e, opcionesPrueba) {

  // opcionesPrueba = opcionesPrueba || null;
  // var esPruebaVisual = opcionesPrueba && opcionesPrueba.modo === "VISUAL";
//     var marca= e.values[0];
//     var nombre = e.values[5];
//     var email = e.values[1];

//     // PASAR e AQUÍ
//     var registro = agregarFolioRegistro(e);

//     var asunto = `Registro número ${registro}`;

//     var email_plano = `
// Hola ${nombre}, has registrado correctamente tu solicitud.

// Tu número de registro es: ${registro}

// Gracias por confiar en nosotros.

// Atentamente,
// Unidad Administrativa - Área de Contratación
// `;

//     var email_html = `
// <p>Hola <strong>${nombre}</strong>, has registrado correctamente tu solicitud.</p>
// <p>Tu número de registro es: <span style="color: red;"><strong>${registro}</strong></span></p>
// <p>Gracias por confiar en nosotros.</p>
// <em>Unidad Administrativa - Área de Contratación</em>
// `;

//     var optsAvanzadas = {
//       name: "Unidad Administrativa Facultad de Odontología - Área de Contratación",
//       htmlBody: email_html
//     };

//     MailApp.sendEmail(email, asunto, email_plano, optsAvanzadas);
//     MailApp.sendEmail("contratacionfo_bog@unal.edu.co", asunto, email_plano, optsAvanzadas);
// }

// function agregarFolioRegistro(e) {

//   var hoja = e.range.getSheet(); // hoja correcta
//   var renglon = e.range.getRow(); // fila real (ej: 63)

//   var columnaRadicado = 30; // AE — cambia si es otra

//   // leer radicados existentes
//   var datos = hoja.getRange(2, columnaRadicado, hoja.getLastRow()).getValues();

//   var ultimoNumero = 0;

//   datos.forEach(function(fila) {
//     if (fila[0]) {
//       var match = fila[0].toString().match(/(\d+)$/);
//       if (match) {
//         var num = parseInt(match[1], 10);
//         if (num > ultimoNumero) ultimoNumero = num;
//       }
//     }
//   });

//   var siguiente = ultimoNumero + 1;

//   var folioRegistro = `UNAL_BOG_2026_FO_${Utilities.formatString("%04d", siguiente)}`;

//   // escribe en la fila correcta (ej 63)
//   hoja.getRange(renglon, columnaRadicado).setValue(folioRegistro);

//   return folioRegistro;
// }