// El PDF rellenable: qué campos lleva, con qué valores y qué JavaScript de Adobe los hace funcionar.
// Aquí solo se describe. `electron/rellenable.mjs` pone los campos en el PDF que imprime Chromium.

import { CAMPO } from './campos.ts'
import { hoja } from './hoja.ts'
import { cent, nota, notaApartado, numero, type Correccion, type RubricaArchivo } from './modelo.ts'

export interface CampoTexto {
  nombre: string
  valor: string
  tamano: number
  /** Máximo de caracteres; con `peine`, uno en cada casilla. */
  maximo?: number
  peine?: boolean
  multilinea?: boolean
  /** JavaScript que filtra lo que se escribe. */
  alEscribir?: string
}
/** Varias casillas de las que solo se marca una. Cada opción vale `o0`, `o1`…; sin marcar, `Off`. */
export interface GrupoOpciones { nombre: string; opciones: string[]; valor?: string }
/** Campo de solo lectura que Adobe recalcula cada vez que cambia otro. */
export interface CampoCalculado { nombre: string; valor: string; tamano: number; calculo: string }
export interface Boton { nombre: string; texto: string; alPulsar: string }

export interface PlanFormulario {
  textos: CampoTexto[]
  grupos: GrupoOpciones[]
  /** En el orden en que Adobe debe calcularlos. */
  calculados: CampoCalculado[]
  botones: Boton[]
  /** JavaScript del documento, disponible para los demás. */
  script: string
}

/**
 * Funciones de Adobe para el documento. Los puntos van en centésimas enteras, como en la app,
 * para que las sumas no arrastren errores de decimales.
 * `rubricasGuardarComo` solo existe si está instalado `adobe/rubricas.js` (ver README).
 */
const FUNCIONES = String.raw`
function rubricaNota(doc, apartados) {
  var s = 0;
  for (var i = 0; i < RUBRICA.length; i++) {
    if (apartados && apartados.indexOf(i) < 0) continue;
    var a = RUBRICA[i];
    for (var nombre in a) {
      var v = String(doc.getField(nombre).value);
      var k = v.charAt(0) === "o" ? Number(v.substring(1)) : -1;
      if (k >= 0 && k < a[nombre].length) s += a[nombre][k];
    }
  }
  return String(s / 100).replace(".", ",");
}
function rubricaGuardar(doc) {
  var codigo = String(doc.getField("${CAMPO.codigo}").valueAsString).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!codigo) {
    app.alert({ cTitle: "Guardar", cMsg: "Escribe primero el DNI o la plica: el archivo se llamará así.", nIcon: 1 });
    return;
  }
  var nombre = codigo + ".pdf";
  if (typeof rubricasGuardarComo === "function") { rubricasGuardarComo(doc, nombre); return; }
  app.alert({ cTitle: "Guardar", cMsg: "Se abrirá «Guardar como». Ponle este nombre:\n\n" + nombre, nIcon: 3 });
  app.execMenuItem("SaveAs");
}`

/** Lo que hace falta para generar el PDF rellenable: la hoja con las marcas de los campos y el plan. */
export function pdfRellenable(r: RubricaArchivo, c?: Correccion): { html: string; plan: PlanFormulario } {
  const elementos = r.apartados.flatMap((a, i) => a.elementos.map((e, j) => ({ e, i, j })))
  const puntos = r.apartados.map((a, i) => Object.fromEntries(a.elementos.map((e, j) => [CAMPO.elemento(i, j), e.opciones.map((o) => cent(o.puntos))])))

  const plan: PlanFormulario = {
    textos: [
      {
        nombre: CAMPO.codigo, valor: c?.codigo ?? '', tamano: 12, maximo: 9, peine: true,
        alEscribir: 'if (!event.willCommit) event.change = event.change.toUpperCase().replace(/[^A-Z0-9]/g, "");',
      },
      { nombre: CAMPO.corrector, valor: c?.corrector ?? '', tamano: 10 },
      ...elementos.map(({ e, i, j }) => ({ nombre: CAMPO.observaciones(i, j), valor: c?.observaciones[e.id] ?? '', tamano: 9, multilinea: true })),
    ],
    grupos: elementos.map(({ e, i, j }) => {
      const marcada = e.opciones.findIndex((o) => o.id === c?.marcas[e.id])
      return { nombre: CAMPO.elemento(i, j), opciones: e.opciones.map((_, k) => CAMPO.opcion(k)), ...(marcada >= 0 ? { valor: CAMPO.opcion(marcada) } : {}) }
    }),
    calculados: [
      ...r.apartados.map((a, i) => ({
        nombre: CAMPO.nota(i), valor: c ? numero(notaApartado(c, a)) : '', tamano: 11, calculo: `event.value = rubricaNota(this, [${i}]);`,
      })),
      { nombre: CAMPO.total, valor: c ? numero(nota(c)) : '', tamano: 13, calculo: 'event.value = rubricaNota(this);' },
    ],
    botones: [{ nombre: CAMPO.guardar, texto: 'Guardar', alPulsar: 'rubricaGuardar(this);' }],
    script: `var RUBRICA = ${JSON.stringify(puntos)};\n${FUNCIONES}`,
  }
  return { html: hoja(r, c, { campos: true }), plan }
}
