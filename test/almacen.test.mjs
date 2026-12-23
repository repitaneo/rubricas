import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { crearAlmacen } from '../electron/almacen.mjs'

test('guarda, lee, avisa de dañados y rechaza rutas raras', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'alm-')), a = crearAlmacen(d)
  assert.deepEqual(a.rubricas(), { datos: [], danados: [] })
  const id = crypto.randomUUID(), cid = crypto.randomUUID()
  a.guardarRubrica({ id, nombre: 'Ñ' }); a.guardarRubrica({ id, nombre: 'Ú' })
  a.guardarCorreccion({ id: cid, rubricaId: id })
  assert.equal(a.rubricas().datos[0].nombre, 'Ú'); assert.equal(a.correcciones(id).datos.length, 1)
  assert.equal(a.rutasRubrica(id).length, 2)
  fs.writeFileSync(path.join(d, 'rubricas', 'x.json'), '{')
  assert.equal(a.rubricas().danados.length, 1); assert.equal(a.rubricas().datos.length, 1)
  assert.throws(() => a.guardarRubrica({ id: '../fuera' })); assert.throws(() => a.correcciones('..'))
  fs.rmSync(d, { recursive: true })
})
test('las operaciones de la pantalla y de Electron coinciden', () => {
  const l = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
  const enMain = [...l('../electron/main.mjs').matchAll(/^op\('(\w+)'/gm)].map((x) => x[1]).sort()
  const enPre = [...l('../electron/preload.cjs').match(/\[([\s\S]*?)\]/)[1].matchAll(/'(\w+)'/g)].map((x) => x[1]).sort()
  assert.deepEqual(enMain, enPre)
})
