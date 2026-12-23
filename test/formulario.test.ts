import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { CAMPO, enlaceCampo, URL_CAMPO } from '../src/campos.ts'
import { pdfRellenable, type PlanFormulario } from '../src/formulario.ts'
import { hoja } from '../src/hoja.ts'
import * as m from '../src/modelo.ts'

function ejemplo() {
  const r = m.nuevaRubrica('Comentario', 'Lengua')
  const a = r.apartados[0]
  a.nombre = 'Presentación'; a.maximo = 3.5
  a.elementos = [m.nuevoElemento('puntos', 1.5), m.nuevoElemento('analitica', 1), m.nuevoElemento('cotejo', 1)]
  a.elementos.forEach((e, i) => { e.nombre = `E${i}` })
  const b = m.nuevoApartado(); b.nombre = 'Contenido'; b.maximo = 0.3
  b.elementos = [0.1, 0.2].map((p, i) => { const e = m.nuevoElemento('cotejo', p); e.nombre = `C${i}`; return e })
  r.apartados.push(b)
  assert.deepEqual(m.revisar(r), [])
  return r
}

/** Ejecuta el JavaScript de Adobe con un documento simulado y devuelve lo que pondría en cada campo calculado. */
function calcularComoAdobe(plan: PlanFormulario, valores: Record<string, string>) {
  const doc = { getField: (n: string) => ({ value: valores[n] ?? 'Off', valueAsString: valores[n] ?? '' }) }
  return Object.fromEntries(plan.calculados.map((c) => {
    const evento = { value: '' }
    new Function('event', 'app', `${plan.script}\n${c.calculo}`).call(doc, evento, {})
    return [c.nombre, evento.value]
  }))
}

test('cada campo del plan tiene su marca en la hoja, y no sobra ninguna', () => {
  const { html, plan } = pdfRellenable(ejemplo())
  const esperadas = [
    ...[...plan.textos, ...plan.calculados, ...plan.botones].map((c) => enlaceCampo(c.nombre)),
    ...plan.grupos.flatMap((g) => g.opciones.map((o) => enlaceCampo(g.nombre, o))),
  ].sort()
  const halladas = [...html.matchAll(/href="([^"]+)"/g)].map((x) => x[1]).sort()
  assert.deepEqual(halladas, esperadas)
})
test('la hoja de la vista previa no lleva marcas de campos', () => {
  const r = ejemplo()
  assert.ok(!hoja(r).includes(URL_CAMPO)); assert.ok(!hoja(r, m.nuevaCorreccion(r, 'Ana')).includes(URL_CAMPO))
})
test('el PDF de una corrección lleva sus valores en los campos', () => {
  const r = ejemplo(), c = m.nuevaCorreccion(r, 'Ana')
  const [e0, , e2] = r.apartados[0].elementos
  c.codigo = '12345678Z'; c.marcas[e0.id] = e0.opciones[1].id; c.marcas[e2.id] = e2.opciones[0].id; c.observaciones[e0.id] = 'Bien'
  const { html, plan } = pdfRellenable(r, c)
  const valor = (n: string) => [...plan.textos, ...plan.calculados].find((t) => t.nombre === n)?.valor
  assert.equal(valor(CAMPO.codigo), '12345678Z'); assert.equal(valor(CAMPO.observaciones(0, 0)), 'Bien')
  assert.equal(plan.grupos[0].valor, 'o1'); assert.equal(plan.grupos[1].valor, undefined); assert.equal(plan.grupos[2].valor, 'o0')
  assert.equal(valor(CAMPO.total), m.numero(m.nota(c)))
  assert.ok(!html.includes('12345678Z'), 'los valores van en los campos, no impresos debajo')
})
test('Adobe suma igual que la app, sin errores de decimales', () => {
  const r = ejemplo(), { plan } = pdfRellenable(r)
  const elementos = r.apartados.flatMap((a, i) => a.elementos.map((e, j) => ({ e, nombre: CAMPO.elemento(i, j) })))
  for (let vuelta = 0; vuelta < 200; vuelta++) {
    const c = m.nuevaCorreccion(r, ''), valores: Record<string, string> = {}
    for (const { e, nombre } of elementos) {
      const k = Math.floor(Math.random() * (e.opciones.length + 1)) - 1 // -1: sin marcar
      if (k >= 0) { c.marcas[e.id] = e.opciones[k].id; valores[nombre] = CAMPO.opcion(k) }
    }
    const adobe = calcularComoAdobe(plan, valores)
    assert.equal(adobe[CAMPO.total], m.numero(m.nota(c)))
    r.apartados.forEach((a, i) => assert.equal(adobe[CAMPO.nota(i)], m.numero(m.notaApartado(c, a))))
  }
  assert.equal(calcularComoAdobe(plan, { [CAMPO.elemento(1, 0)]: 'o0', [CAMPO.elemento(1, 1)]: 'o0' })[CAMPO.nota(1)], '0,3')
})
test('el botón Guardar propone DNI.pdf y pide el código si falta', () => {
  const { plan } = pdfRellenable(ejemplo())
  const correr = (codigo: string, confianza?: (d: unknown, n: string) => void) => {
    const hecho: string[] = []
    const app = { alert: (a: { cMsg: string }) => hecho.push(`aviso: ${a.cMsg}`), execMenuItem: (x: string) => hecho.push(`menú: ${x}`) }
    const doc = { getField: () => ({ valueAsString: codigo }) }
    new Function('app', 'rubricasGuardarComo', `${plan.script}\n${plan.botones[0].alPulsar}`).call(doc, app, confianza)
    return hecho
  }
  assert.deepEqual(correr('x1234567l').map((h) => h.replace(/\n/g, ' ')), ['aviso: Se abrirá «Guardar como». Ponle este nombre:  X1234567L.pdf', 'menú: SaveAs'])
  assert.match(correr('')[0], /Escribe primero el DNI/); assert.equal(correr('').length, 1)
  let propuesto = ''
  assert.deepEqual(correr('7K2M9', (_d, n) => { propuesto = n }), []); assert.equal(propuesto, '7K2M9.pdf')
})
test('la dirección de las marcas es la misma en la app y en Electron', () => {
  const enElectron = /URL_CAMPO = '([^']+)'/.exec(fs.readFileSync(new URL('../electron/rellenable.mjs', import.meta.url), 'utf8'))![1]
  assert.equal(enElectron, URL_CAMPO)
})
