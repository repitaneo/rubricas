/*
 * Rúbricas: botón «Guardar» de los PDF rellenables.
 *
 * Por seguridad, un PDF no puede proponer por sí solo el nombre con que se guarda. Este archivo
 * le da ese permiso al botón «Guardar» de los PDF de Rúbricas, y solo a él: abre «Guardar como»
 * con el DNI o la plica ya escrito como nombre. Si el archivo ya existe, lo avisa el sistema.
 *
 * Sin este archivo el botón también funciona: avisa del nombre y abre el «Guardar como» normal.
 *
 * Instalación: cierra Adobe y copia este archivo en la carpeta JavaScripts de Adobe.
 *   Mac:     ~/Library/Application Support/Adobe/Acrobat/DC/JavaScripts/
 *   Windows: %APPDATA%\Adobe\Acrobat\DC\JavaScripts\
 * Si la carpeta no existe, créala. Comprueba además que en Preferencias > JavaScript esté
 * activado «Habilitar Acrobat JavaScript».
 */
var rubricasGuardarComo = app.trustedFunction(function (doc, nombre) {
  app.beginPriv();
  var destino = app.browseForDoc({ bSave: true, cFilenameInit: nombre });
  if (destino) doc.saveAs({ cPath: destino.cPath, cFS: destino.cFS });
  app.endPriv();
});
