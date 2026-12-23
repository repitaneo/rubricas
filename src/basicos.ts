// Utilidades sin dependencias: identificadores, copias y aritmética de puntos.

export const nuevoId = () => crypto.randomUUID()
export const ahora = () => new Date().toISOString()
export const clonar = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

// Se suma en centésimas enteras para que 0,1 + 0,2 sea exactamente 0,3.
export const cent = (n: number) => Math.round(n * 100)
export const sumar = (ns: number[]) => ns.reduce((a, n) => a + cent(n), 0) / 100
export const maximoDe = (ns: number[]) => ns.reduce((m, n) => Math.max(m, n), 0)
export const numero = (n: number) => String(cent(n) / 100).replace('.', ',')
export function leerNumero(texto: string): number | null {
  const t = texto.trim().replace(',', '.')
  if (!/^(\d{1,4}(\.\d{0,2})?|\.\d{1,2})$/.test(t)) return null
  return Number(t)
}

/** Reparto proporcional de mayor a menor, redondeado a cuartos de punto cuando se puede. */
export function repartir(maximo: number, n: number): number[] {
  if (n < 2) return [maximo]
  const con = (paso: number) => Array.from({ length: n }, (_, i) =>
    i === 0 ? maximo : cent(Math.round((maximo * (n - 1 - i)) / (n - 1) / paso) * paso) / 100)
  const cuartos = con(0.25)
  return cuartos.every((v, i) => i === 0 || v < cuartos[i - 1]) ? cuartos : con(0.01)
}
