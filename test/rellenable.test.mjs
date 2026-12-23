import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PDFDocument, PDFHexString, PDFName, PDFRadioGroup, PDFString, PDFTextField } from 'pdf-lib'
import { hacerRellenable, URL_CAMPO } from '../electron/rellenable.mjs'

/** Un PDF como el que imprime Chromium: enlaces con la marca de cada campo, y un enlace normal. */
async function impreso(marcas) {
  const doc = await PDFDocument.create()
  const paginas = [doc.addPage(), doc.addPage()]
  for (const [p, uri, y] of [...marcas, [0, 'https://ejemplo.org/', 10], [1, 'https://ejemplo.org/', 10]]) {
    const enlace = doc.context.register(doc.context.obj({
      Type: 'Annot', Subtype: 'Link', Rect: [50, y, 150, y + 20], A: { S: 'URI', URI: PDFString.of(uri) },
    }))
    const pagina = paginas[p]
    pagina.node.set(PDFName.of('Annots'), doc.context.obj([...(pagina.node.Annots()?.asArray() ?? []), enlace]))
  }
  return doc.save()
}

const plan = {
  textos: [{ nombre: 'codigo', valor: '12345678Z', tamano: 12, maximo: 9, peine: true, alEscribir: 'event.change = "";' }, { nombre: 'sin_sitio', valor: '', tamano: 9 }],
  grupos: [{ nombre: 'el_0_0', opciones: ['o0', 'o1'], valor: 'o1' }],
  calculados: [{ nombre: 'total', valor: '2', tamano: 13, calculo: 'event.value = 2;' }],
  botones: [{ nombre: 'guardar', texto: 'Guardar', alPulsar: 'rubricaGuardar(this);' }],
  script: 'var RUBRICA = [];',
}

test('cambia las marcas por campos y deja los demás enlaces', async () => {
  const bytes = await hacerRellenable(await impreso([
    [0, `${URL_CAMPO}codigo`, 700], [1, `${URL_CAMPO}codigo`, 700],
    [0, `${URL_CAMPO}el_0_0/o0`, 600], [0, `${URL_CAMPO}el_0_0/o1`, 570],
    [1, `${URL_CAMPO}total`, 100], [0, `${URL_CAMPO}guardar`, 750],
  ]), plan)
  const doc = await PDFDocument.load(bytes)
  const form = doc.getForm()
  assert.deepEqual(form.getFields().map((f) => f.getName()).sort(), ['codigo', 'el_0_0', 'guardar', 'total'])

  const codigo = form.getTextField('codigo')
  assert.equal(codigo.getText(), '12345678Z'); assert.ok(codigo.isCombed())
  assert.equal(codigo.acroField.getWidgets().length, 2, 'un sitio en cada página')
  const grupo = form.getRadioGroup('el_0_0')
  assert.ok(grupo instanceof PDFRadioGroup); assert.equal(grupo.getSelected(), 'o1')
  const total = form.getTextField('total')
  assert.ok(total instanceof PDFTextField && total.isReadOnly())

  const js = (dict) => dict.lookup(PDFName.of('JS'), PDFHexString).decodeText()
  assert.equal(js(total.acroField.dict.lookup(PDFName.of('AA')).lookup(PDFName.of('C'))), 'event.value = 2;')
  assert.equal(form.acroForm.dict.lookup(PDFName.of('CO')).size(), 1)
  const boton = form.getButton('guardar').acroField.getWidgets()[0]
  assert.equal(js(boton.dict.lookup(PDFName.of('A'))), 'rubricaGuardar(this);')
  assert.equal(boton.getFlags() & 4, 0, 'el botón no sale al imprimir')

  const enlaces = doc.getPages().flatMap((p) => p.node.Annots().asArray().map((r) => doc.context.lookup(r))).filter((a) => a.get(PDFName.of('Subtype')) === PDFName.of('Link'))
  assert.equal(enlaces.length, 2, 'solo quedan los enlaces normales, uno por página')
  assert.ok(doc.catalog.lookup(PDFName.of('Names')).has(PDFName.of('JavaScript')))
})
