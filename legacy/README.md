# legacy/ — Sistema anterior de Apps Script (archivado)

Esta carpeta conserva el **sistema anterior** de Google Apps Script del Área de
Contratación (Facultad de Odontología · UNAL), previo al **SGC** (Sistema de
Gestión de Solicitudes de Contratación).

## Contenido

- **`Código.js`** — script principal del sistema viejo (~2970 líneas). Manejaba
  el radicado, la notificación al recibir el formulario, el correo al
  solicitante y la validación de horario de atención.
- **`informe.js`** — utilidades de informe/reporte del sistema viejo.

## Estado: NO está en funcionamiento

Este código **ya no opera** y se conserva **sólo como referencia**, por si
fuera necesario recuperar algún detalle de la lógica anterior.

## ⚠️ NO desplegar junto al SGC

**No debe desplegarse** junto al sistema nuevo. Si ambos corrieran a la vez
sobre el mismo libro/formulario se producirían **dobles notificaciones y dobles
radicados**. Para evitarlo:

- El archivo **`.claspignore`** de la raíz excluye `legacy/**`, de modo que
  `clasp push` **no sube** este código a Apps Script.
- En Apps Script, el disparador `onFormSubmit` debe apuntar al
  `Controller.onFormSubmit` del SGC, **no** al `notificarOnFormSubmit` viejo.

## Qué se rescató de este sistema viejo

Se reimplementó en el SGC la **lógica del horario de atención** (lunes a
viernes, 8:00 a. m. a 4:00 p. m., con aviso cuando la solicitud entra fuera de
ese horario), que vivía en `notificarOnFormSubmit`. Ahora está repartida en:

- **`18_HorarioService.gs`** — reglas de horario y traslado de la fecha de
  radicado al siguiente día hábil.
- **`09_NotificationService.gs`** — `enviarConfirmacionRadicacion`, el correo
  de acuse de recibo al solicitante, con el recuadro de aviso "fuera de
  horario".
- **`08_Controller.gs`** — integración del traslado y del envío del acuse en el
  flujo de registro.

## Nota sobre el formato de radicado

- Formato **viejo**: `UNAL_BOG_2026_FO_` (guiones bajos).
- Formato **nuevo** (SGC): `UNAL-BOG-2027-FO-NNNN` (guiones y consecutivo con
  ceros a la izquierda).
