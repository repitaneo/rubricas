// Convierte el PDF que imprime Chromium en un formulario de Adobe.
//
// La hoja marca cada sitio rellenable con un enlace a URL_CAMPO. Chromium guarda cada enlace
// como una anotación con su posición exacta en la página, así que aquí no hay que calcular
// nada: se quitan esas anotaciones y en su lugar se ponen los campos que describe el plan
// (ver PlanFormulario en src/formulario.ts).

import {
  AnnotationFlags, lineTo, moveTo, PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFString,
  popGraphicsState, pushGraphicsState, rgb, setLineWidth, setStrokingRgbColor, StandardFonts, stroke, TextAlignment,
} from 'pdf-lib'

/** Debe coincidir con URL_CAMPO de src/campos.ts. */
export const URL_CAMPO = 'https://campo.rubricas.invalid/'

const texto = (x) => (x instanceof PDFString || x instanceof PDFHexString ? x.decodeText() : undefined)

/** Saca de cada página las marcas de los campos. Devuelve, por cada marca, dónde está. */
function sacarMarcas(doc) {
  const marcas = new Map()
  for (const pagina of doc.getPages()) {
    const anotaciones = pagina.node.Annots()
    if (!anotaciones) continue
    const quedan = []
    for (const ref of anotaciones.asArray()) {
      const a = doc.context.lookup(ref)
      const uri = a instanceof PDFDict ? texto(a.lookup(PDFName.of('A'), PDFDict)?.get(PDFName.of('URI'))) : undefined
      if (!uri?.startsWith(URL_CAMPO)) { quedan.push(ref); continue }
      const [x1, y1, x2, y2] = a.lookup(PDFName.of('Rect'), PDFArray).asArray().map((n) => n.asNumber())
      const clave = decodeURIComponent(uri.slice(URL_CAMPO.length))
      const sitio = { pagina, x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) }
      marcas.set(clave, [...(marcas.get(clave) ?? []), sitio])
    }
    pagina.node.set(PDFName.of('Annots'), doc.context.obj(quedan))
  }
  return marcas
}

const accion = (doc, js) => doc.context.obj({ Type: 'Action', S: 'JavaScript', JS: PDFHexString.fromText(js) })
/** Acciones del campo: K al escribir, C al calcular. */
const acciones = (doc, campo, porEvento) =>
  campo.acroField.dict.set(PDFName.of('AA'), doc.context.obj(Object.fromEntries(Object.entries(porEvento).map(([k, js]) => [k, accion(doc, js)]))))

/** Sin fondo ni borde: debajo ya está la línea o la casilla impresa. */
const transparente = { backgroundColor: undefined, borderColor: undefined, borderWidth: 0 }

/** Aspa como la de la hoja, y nada cuando no está marcada, para que se vea la casilla impresa. */
function aspa(_grupo, widget) {
  const { width, height } = widget.getRectangle()
  const m = Math.min(width, height) * 0.22
  const on = [
    pushGraphicsState(), setStrokingRgbColor(0.07, 0.07, 0.07), setLineWidth(Math.min(width, height) * 0.15),
    moveTo(m, m), lineTo(width - m, height - m), stroke(), moveTo(m, height - m), lineTo(width - m, m), stroke(),
    popGraphicsState(),
  ]
  return { normal: { on, off: [] } }
}

/** Las fuentes estándar de PDF no tienen todos los caracteres: los que falten se cambian por «?». */
const apto = (fuente, s) => {
  const tiene = new Set(fuente.getCharacterSet())
  return [...s].map((ch) => (ch === '\n' || tiene.has(ch.codePointAt(0)) ? ch : '?')).join('')
}

export async function hacerRellenable(bytes, plan) {
  const doc = await PDFDocument.load(bytes)
  const marcas = sacarMarcas(doc)
  const form = doc.getForm()
  const fuente = await doc.embedFont(StandardFonts.Helvetica)
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold)
  const sitios = (clave) => marcas.get(clave) ?? []

  for (const t of plan.textos) {
    if (!sitios(t.nombre).length) continue
    const f = form.createTextField(t.nombre)
    if (t.maximo) f.setMaxLength(t.maximo)
    if (t.peine) { f.enableCombing(); f.setAlignment(TextAlignment.Center) }
    if (t.multilinea) f.enableMultiline()
    f.disableSpellChecking()
    f.setText(apto(fuente, t.valor))
    for (const s of sitios(t.nombre)) f.addToPage(s.pagina, { ...s, ...transparente, font: fuente })
    f.setFontSize(t.tamano)
    f.updateAppearances(fuente)
    if (t.alEscribir) acciones(doc, f, { K: t.alEscribir })
  }

  for (const g of plan.grupos) {
    const f = form.createRadioGroup(g.nombre)
    for (const o of g.opciones) for (const s of sitios(`${g.nombre}/${o}`)) f.addOptionToPage(o, s.pagina, { ...s, ...transparente })
    if (!f.getOptions().length) { form.removeField(f); continue }
    f.enableOffToggling() // se puede desmarcar con otro clic
    if (g.valor) f.select(g.valor)
    f.updateAppearances(aspa)
  }

  const calculados = []
  for (const c of plan.calculados) {
    if (!sitios(c.nombre).length) continue
    const f = form.createTextField(c.nombre)
    f.setText(c.valor)
    for (const s of sitios(c.nombre)) f.addToPage(s.pagina, { ...s, ...transparente, font: negrita })
    f.setAlignment(TextAlignment.Center)
    f.setFontSize(c.tamano)
    f.enableReadOnly()
    f.updateAppearances(negrita)
    acciones(doc, f, { C: c.calculo })
    calculados.push(f.acroField.ref)
  }
  // Orden en que Adobe recalcula.
  form.acroForm.dict.set(PDFName.of('CO'), doc.context.obj(calculados))

  for (const b of plan.botones) {
    if (!sitios(b.nombre).length) continue
    const f = form.createButton(b.nombre)
    for (const s of sitios(b.nombre)) f.addToPage(b.texto, s.pagina, { ...s, font: negrita, textColor: rgb(1, 1, 1), backgroundColor: rgb(0.15, 0.36, 0.85), borderWidth: 0 })
    f.setFontSize(10)
    f.updateAppearances(negrita)
    for (const w of f.acroField.getWidgets()) {
      w.setFlagTo(AnnotationFlags.Print, false) // se ve en pantalla, no en papel
      w.dict.set(PDFName.of('A'), accion(doc, b.alPulsar))
    }
  }

  doc.addJavaScript('rubrica', plan.script)
  // Las apariencias ya están hechas; si pdf-lib las rehiciera, pondría las suyas por defecto.
  return doc.save({ updateFieldAppearances: false })
}
