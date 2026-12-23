// Reglas de las actualizaciones, sin Electron, para poder probarlas.

/** Repositorio público donde se publican las versiones. Debe coincidir con build.publish de package.json. */
export const REPOSITORIO = { owner: 'repitaneo', repo: 'rubricas' }

/** Compara versiones como 1.2.3 o v1.2.3. Lo que va tras un guion (1.2.0-beta) cuenta como anterior a 1.2.0. */
export function esMasNueva(candidata, actual) {
  const partes = (v) => {
    const [num, previa] = String(v).replace(/^v/, '').split('-', 2)
    return { n: num.split('.').map((x) => Number.parseInt(x, 10) || 0), previa: previa ?? null }
  }
  const a = partes(candidata), b = partes(actual)
  for (let i = 0; i < 3; i++) if ((a.n[i] ?? 0) !== (b.n[i] ?? 0)) return (a.n[i] ?? 0) > (b.n[i] ?? 0)
  if (a.previa === b.previa) return false
  if (a.previa === null) return true // 1.2.0 es más nueva que 1.2.0-beta
  if (b.previa === null) return false
  return a.previa > b.previa
}

/**
 * De una release de GitHub, el .dmg para este Mac. Los nombres llevan la arquitectura
 * (ver mac.artifactName en package.json): x64 para Intel y arm64 para chip de Apple.
 */
export function dmgPara(release, arquitectura) {
  const dmgs = (release?.assets ?? []).filter((a) => a.name.endsWith('.dmg'))
  return dmgs.find((a) => a.name.includes(`-${arquitectura}.`)) ?? null
}
