import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { dmgPara, esMasNueva, REPOSITORIO } from '../electron/versiones.mjs'

test('compara versiones', () => {
  for (const [a, b] of [['v0.2.0', '0.1.0'], ['1.0.0', '0.9.9'], ['0.10.0', '0.9.0'], ['1.2.0', '1.2.0-beta'], ['1.2.0-rc', '1.2.0-beta']]) {
    assert.ok(esMasNueva(a, b), `${a} > ${b}`); assert.ok(!esMasNueva(b, a), `${b} < ${a}`)
  }
  assert.ok(!esMasNueva('v0.1.0', '0.1.0'))
})
test('elige el .dmg de cada Mac', () => {
  const release = { assets: ['Rubricas-0.2.0-x64.dmg', 'Rubricas-0.2.0-arm64.dmg', 'Rubricas-0.2.0-Setup.exe', 'latest.yml'].map((name) => ({ name })) }
  assert.equal(dmgPara(release, 'x64').name, 'Rubricas-0.2.0-x64.dmg')
  assert.equal(dmgPara(release, 'arm64').name, 'Rubricas-0.2.0-arm64.dmg')
  assert.equal(dmgPara({ assets: [] }, 'x64'), null); assert.equal(dmgPara(undefined, 'x64'), null)
})
test('los nombres de los instaladores y el repositorio cuadran con la configuración', () => {
  const p = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.deepEqual({ owner: p.build.publish.owner, repo: p.build.publish.repo }, REPOSITORIO)
  assert.equal(p.build.mac.artifactName, 'Rubricas-${version}-${arch}.${ext}', 'dmgPara busca la arquitectura en el nombre')
  for (const n of [p.build.mac.artifactName, p.build.nsis.artifactName]) assert.ok(!n.includes(' '), 'GitHub cambia los espacios por puntos')
})
