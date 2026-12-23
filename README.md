# Rúbricas

App de escritorio para crear rúbricas de corrección, exportarlas a PDF y corregir exámenes con ellas.

## Ponerla en marcha en el Mac

Necesitas [Node.js](https://nodejs.org) 22.12 o posterior. Abre esta carpeta en Cursor, abre el terminal y escribe:

```
npm install
npm start
```

La primera vez tarda más, porque descarga Electron.

## Crear la app instalable

```
npm run mac
```

En la carpeta `instalador` aparecen dos archivos `.dmg`: el que lleva `arm64` es para Mac con chip Apple, y el otro para Mac con Intel.

La app no está firmada con una cuenta de desarrollador de Apple. En otro Mac, el sistema la bloqueará la primera vez y habrá que autorizarla en Ajustes del Sistema > Privacidad y seguridad.

`npm run windows` está preparado para la versión de Windows, pero todavía no se ha probado.

## El PDF rellenable

Los PDF que genera la app (en blanco o de una corrección) son formularios. Con **Adobe Acrobat Reader** se pueden usar sin la app:

- Se marca una opción por elemento (otro clic la desmarca), y la nota de cada apartado y el total se suman solos.
- Se escriben el DNI o la plica, el corrector y las observaciones.
- El botón **Guardar** (solo se ve en pantalla, no al imprimir) guarda el PDF con el nombre `DNI.pdf`. Si falta el DNI, pide escribirlo primero.

Por seguridad, Adobe no deja que un PDF proponga por sí solo el nombre del archivo. Hay dos casos:

- **Sin nada instalado:** el botón avisa del nombre que hay que poner y abre «Guardar como».
- **Con el archivo `adobe/rubricas.js` instalado:** «Guardar como» se abre con `DNI.pdf` ya escrito. Si el archivo ya existe, lo avisa el sistema. Las instrucciones para instalarlo están al principio de ese archivo. Hay que instalarlo una vez en cada ordenador donde se corrija.

Vista Previa del Mac, los navegadores y otros visores muestran y rellenan los campos, pero no ejecutan JavaScript: no suman y el botón no hace nada.

## Dónde se guardan los datos

En el Mac, en `~/Library/Application Support/Rúbricas/datos` (con `npm start` puede ser `rubricas` en lugar de `Rúbricas`):

- `rubricas/`: un archivo por rúbrica.
- `correcciones/`: una carpeta por rúbrica y un archivo por corrección. Contienen DNI y notas sin cifrar.
- `apartados/`: los apartados guardados para reutilizar.

Los archivos `.rubrica` que se envían a otras personas llevan solo la estructura, nunca correcciones.

## Reglas que conviene respetar al cambiar el código

- Cada elemento de un apartado tiene su propio tipo: con puntos, analítica o lista de cotejo. En un mismo apartado se pueden mezclar.
- La suma de los máximos de los elementos no puede superar el máximo del apartado. Si se pasa, no se puede exportar ni corregir. Si falta, solo se avisa.
- Una versión queda fijada al exportarla o al corregir con ella. El siguiente cambio abre una versión nueva.
- Cada corrección guarda una copia de la rúbrica con la que se hizo, así que su nota no cambia aunque cambie la rúbrica.
- Una rúbrica recibida no se edita: se crea una copia.
- Si cambia la forma del archivo, sube `FORMATO` en `src/modelo.ts` y añade la conversión en `migrarRubrica`. Hoy se lee el formato 1 (tipo en el apartado) y se guarda el 2 (tipo en cada elemento). Las versiones anteriores de la app no abren el formato 2: piden actualizarse.

## Cómo está organizado

| Archivo | Qué contiene |
|---|---|
| `src/tipos.ts` | Los tipos de elemento. `TipoElemento` resuelve lo común y `ConPuntos`, `Analitica` y `Cotejo` cambian solo lo suyo. Para añadir un tipo, crea otra subclase y añádela a `TIPOS` |
| `src/modelo.ts` | Datos, reglas de puntos, versiones, lectura de archivos y conversión de formatos anteriores |
| `src/basicos.ts` | Identificadores y aritmética de puntos sin errores de decimales |
| `src/hoja.ts` | La hoja A4, para la vista previa y el PDF |
| `src/formulario.ts`, `src/campos.ts` | Los campos del PDF rellenable y su JavaScript de Adobe |
| `electron/rellenable.mjs` | Pone los campos en el PDF impreso. La hoja marca cada campo con un enlace y Chromium guarda su posición al imprimir; este archivo cambia cada enlace por su campo |
| `adobe/rubricas.js` | Script opcional para Adobe, para que Guardar proponga el nombre |
| `src/Biblioteca.tsx`, `src/Editor.tsx`, `src/Corregir.tsx` | Las tres pantallas |
| `electron/main.mjs` | Ventana, archivos y PDF |
| `electron/almacen.mjs` | Guardado en disco |

`npm test` pasa las pruebas. `npm run web` abre las pantallas en el navegador, sin guardar nada.

## Pendiente

- Apartados por penalización, que restan puntos.
- Exámenes con varios ejercicios.
- Versión de Windows probada.
