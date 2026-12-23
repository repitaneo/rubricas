import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as m from '../src/modelo.ts'
import { hoja } from '../src/hoja.ts'

function ejemplo() {
  const r = m.nuevaRubrica('Comentario de texto', 'Lengua')
  const el = (nombre: string, ops: [string, number][]): m.Elemento => ({ id: crypto.randomUUID(), tipo: 'puntos', nombre, opciones: ops.map(([t, p]) => m.nuevaOpcion(t, p)) })
  const a = r.apartados[0]
  a.nombre = 'Presentación'; a.maximo = 4
  a.elementos = [el('Incluye título', [['Bien', 2], ['Regular', 1], ['Mal', 0]]), el('Espaciado', [['Correcto', 1], ['Escaso', 0.5], ['Nulo', 0]]), el('Legibilidad', [['Correcta', 1], ['Incorrecta', 0]])]
  return r
}

test('los puntos cuadran, se pasan o faltan', () => {
  const r = ejemplo()
  assert.deepEqual(m.revisar(r), [])
  r.apartados[0].maximo = 3.5
  assert.match(m.revisar(r)[0].texto, /se pasa 0,5/); assert.ok(m.revisar(r)[0].grave)
  r.apartados[0].maximo = 5
  assert.match(m.revisar(r)[0].texto, /falta repartir 1/); assert.ok(!m.revisar(r)[0].grave)
})
test('los decimales se suman sin error', () => {
  assert.equal(m.sumar([0.1, 0.2]), 0.3)
  assert.equal(m.sumar([0.33, 0.33, 0.34]), 1)
  assert.equal(m.leerNumero('0,5'), 0.5); assert.equal(m.leerNumero('.5'), 0.5)
  for (const t of ['', 'a', '-1', '1,2,3', '0,125']) assert.equal(m.leerNumero(t), null)
})
test('reparto entre niveles', () => {
  assert.deepEqual(m.repartir(3, 4), [3, 2, 1, 0])
  assert.deepEqual(m.repartir(2, 4), [2, 1.25, 0.75, 0])
  for (const max of [0.5, 0.1, 1, 2.3, 7]) for (let n = 2; n < 7; n++) { const p = m.repartir(max, n); assert.equal(p[0], max); assert.equal(p[n - 1], 0); assert.ok(p.every((v, i) => !i || v <= p[i - 1])) }
})
test('cada elemento tiene su tipo y cambiarlo no toca a los demás', () => {
  const a = ejemplo().apartados[0]
  const [titulo, espaciado] = a.elementos
  a.elementos[0] = m.tipoDe('analitica').convertir(titulo)
  a.elementos[1] = m.tipoDe('cotejo').convertir(espaciado)
  assert.deepEqual(a.elementos.map((e) => e.tipo), ['analitica', 'cotejo', 'puntos'])
  assert.equal(a.elementos[0].id, titulo.id); assert.equal(a.elementos[0].nombre, 'Incluye título')
  assert.equal(a.elementos[0].opciones.length, 4)
  assert.deepEqual(a.elementos[1].opciones.map((o) => [o.texto, o.puntos]), [['Sí', 1], ['No', 0]])
  assert.equal(m.repartidos(a), 4); assert.deepEqual(m.revisarApartado(a), [])
  assert.equal(m.tiposDe(a), 'Analítica, Lista de cotejo, Con puntos')
})
test('pasar a «con puntos» conserva las opciones sin las descripciones', () => {
  const e = m.nuevoElemento('analitica', 3)
  e.opciones[0].descripcion = 'Lo explica todo'
  const p = m.tipoDe('puntos').convertir(e)
  assert.deepEqual(p.opciones.map((o) => o.texto), ['Excelente', 'Bien', 'Regular', 'Mal'])
  assert.ok(p.opciones.every((o) => o.descripcion === undefined)); assert.equal(m.maximoElemento(p), 3)
  assert.equal(m.tipoDe('puntos').convertir(p), p)
})
test('las reglas dependen del tipo de cada elemento', () => {
  const [puntos, analitica, cotejo] = m.TIPOS
  assert.ok(puntos instanceof m.TipoElemento && analitica instanceof m.Analitica && cotejo instanceof m.Cotejo)
  assert.ok(analitica.maximoRepartible && !puntos.maximoRepartible && !cotejo.textosEditables)
  const c = m.nuevoElemento('cotejo'); c.nombre = 'Firma'
  assert.deepEqual(cotejo.revisar(c), [])
  c.opciones.push(m.nuevaOpcion('A veces', 0))
  assert.match(cotejo.revisar(c).join(), /solo hay Sí y No/)
  const n = m.nuevoElemento('analitica'); n.nombre = 'Ortografía'; n.opciones[1].texto = ''
  assert.deepEqual(analitica.revisar(n), ['hay un nivel sin nombre'])
  analitica.fijarMaximo(n, 2); assert.deepEqual(n.opciones.map((o) => o.puntos), [2, 1.25, 0.75, 0])
  assert.ok(analitica.enColumnas(n) && !puntos.enColumnas(n))
  assert.throws(() => m.tipoDe('raro' as m.Tipo), /desconocido/)
})
test('los datos del formato 1, con el tipo en el apartado, se siguen leyendo', () => {
  const v2 = m.paraArchivo(ejemplo())
  const v1: any = { ...m.clonar(v2), formato: 1 }
  const ap = v1.apartados[0]
  ap.tipo = 'analitica'; ap.niveles = ['Bien', 'Regular', 'Mal']
  for (const e of ap.elementos) delete e.tipo
  const leida = m.leerArchivo(JSON.stringify(v1))
  assert.equal(leida.formato, m.FORMATO)
  assert.ok(leida.apartados[0].elementos.every((e) => e.tipo === 'analitica'))
  assert.ok(!('tipo' in leida.apartados[0]) && !('niveles' in leida.apartados[0]))
  const guardado = m.migrarApartado(m.clonar(ap)); assert.equal(guardado.elementos[2].tipo, 'analitica')
  const c = m.migrarCorreccion({ ...m.nuevaCorreccion(v2, 'Ana'), formato: 1, rubrica: v1 })
  assert.equal(c.formato, m.FORMATO); assert.equal(c.rubrica.apartados[0].elementos[0].tipo, 'analitica')
  assert.equal(m.migrarRubrica(v2), v2)
})
test('la versión solo sube al cambiar algo ya usado', () => {
  let r = ejemplo()
  r = m.editar(r, (x) => { x.nombre = 'A' }); assert.equal(r.version, 1)
  r = m.publicar(r)
  r = m.editar(r, (x) => { x.nombre = 'B' }); assert.equal(r.version, 2)
  r = m.editar(r, (x) => { x.nombre = 'C' }); assert.equal(r.version, 2)
})
test('el archivo se lee igual que se escribe y no lleva datos locales', () => {
  const r = ejemplo(), t = JSON.stringify(m.paraArchivo(r))
  assert.ok(!t.includes('local')); assert.deepEqual(m.leerArchivo(t), m.paraArchivo(r))
})
test('los archivos incorrectos se rechazan con un mensaje', () => {
  const con = (f: (d: any) => void) => { const d: any = m.paraArchivo(ejemplo()); f(d); return () => m.leerArchivo(JSON.stringify(d)) }
  assert.throws(() => m.leerArchivo('hola'), /dañado/); assert.throws(() => m.leerArchivo('null'), /no es una rúbrica/)
  assert.throws(con((d) => { d.formato = m.FORMATO + 1 }), /más nueva/)
  assert.throws(con((d) => { d.id = '../../x' }), /modificado/)
  assert.throws(con((d) => { d.apartados[0].elementos[0].opciones[0].puntos = 9 }), /se pasa/)
  assert.throws(con((d) => { d.apartados[0].elementos[1].tipo = 'raro' }), /no conoce/)
  assert.throws(con((d) => { d.formato = 1; d.apartados[0].tipo = 'raro'; for (const e of d.apartados[0].elementos) delete e.tipo }), /no conoce/)
  assert.throws(con((d) => { d.apartados[0].elementos = null }), /incompleto/)
  assert.throws(con((d) => { d.apartados = [null] }))
})
test('importar nunca pisa lo propio', () => {
  const mia = ejemplo(), f = m.paraArchivo(mia)
  assert.equal(m.importar(undefined, f).caso, 'nueva'); assert.equal(m.importar(mia, f).caso, 'repetida')
  const otra = { ...f, version: 2, nombre: 'Otra' }
  const c = m.importar(mia, otra); assert.equal(c.caso, 'copia'); assert.notEqual(c.rubrica.id, mia.id)
  const recibida = m.importar(undefined, f).rubrica
  assert.equal(m.importar(recibida, otra).caso, 'actualizada'); assert.equal(m.importar(m.importar(recibida, otra).rubrica, f).caso, 'antigua')
})
test('la corrección suma y no cambia si cambia la rúbrica', () => {
  let r = ejemplo()
  const c = m.nuevaCorreccion(r, 'Ana'), [t, e] = r.apartados[0].elementos
  c.marcas[t.id] = t.opciones[0].id; c.marcas[e.id] = e.opciones[1].id
  r = m.editar(m.publicar(r), (x) => { x.apartados[0].elementos[0].opciones[0].puntos = 0 })
  assert.equal(m.nota(c), 2.5); assert.equal(m.sinMarcar(c), 1)
})
test('DNI, NIE y plica', () => {
  for (const c of ['12345678Z', 'X1234567L', '7K2M9']) assert.ok(m.revisarCodigo(c).ok, c)
  for (const c of ['', '12345678A', '123', 'ABCDEF']) assert.ok(!m.revisarCodigo(c).ok, c)
  assert.equal(m.limpiarCodigo(' 12.345.678-z'), '12345678Z')
})
test('la hoja escapa el texto', () => {
  const r = ejemplo(); r.nombre = '<img src=x>'; assert.ok(!hoja(r).includes('<img'))
})
