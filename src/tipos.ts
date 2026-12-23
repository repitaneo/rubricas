// Tipos de elemento. Cada elemento de un apartado elige el suyo.
//
// Los datos se guardan como objetos simples (así se copian, se deshacen y se escriben en JSON
// sin más). El comportamiento de cada tipo vive en una jerarquía de clases: `TipoElemento`
// resuelve lo común y cada subclase cambia solo lo que la distingue. La pantalla, la hoja y
// las reglas preguntan al tipo del elemento en lugar de comparar su nombre.

import { maximoDe, nuevoId, repartir } from './basicos.ts'

export type Tipo = 'puntos' | 'analitica' | 'cotejo'
export interface Opcion { id: string; texto: string; puntos: number; descripcion?: string }
export interface Elemento { id: string; tipo: Tipo; nombre: string; opciones: Opcion[] }

export const nuevaOpcion = (texto = '', puntos = 0): Opcion => ({ id: nuevoId(), texto, puntos })
export const maximoElemento = (e: Elemento) => maximoDe(e.opciones.map((o) => o.puntos))

export abstract class TipoElemento {
  abstract readonly tipo: Tipo
  /** Nombre del tipo en la pantalla. */
  abstract readonly nombre: string
  /** Cómo se llama un elemento de este tipo. */
  readonly que: string = 'elemento'
  /** Cómo se llama cada una de sus opciones. */
  readonly nombreOpcion: string = 'Opción'
  /** La misma palabra con su artículo, para los avisos. */
  readonly unaOpcion: string = 'una opción'
  /** Si se puede cambiar el texto de las opciones. */
  readonly textosEditables: boolean = true
  /** Si se pueden añadir y quitar opciones. */
  readonly opcionesVariables: boolean = true
  /** Si cada opción lleva una descripción de lo que se espera. */
  readonly conDescripcion: boolean = false
  /** Si se escribe el máximo del elemento y se reparte entre sus opciones. */
  readonly maximoRepartible: boolean = false
  readonly minimoOpciones: number = 2

  /** Textos de las opciones con que nace un elemento, de la que más puntúa a la que menos. */
  protected abstract textosIniciales(): string[]

  crear(maximo = 1, nombre = ''): Elemento {
    const textos = this.textosIniciales()
    const puntos = repartir(maximo, textos.length)
    return { id: nuevoId(), tipo: this.tipo, nombre, opciones: textos.map((t, i) => nuevaOpcion(t, puntos[i])) }
  }

  /** Pasa un elemento de otro tipo a este. Conserva su identidad, su nombre y su máximo. */
  convertir(e: Elemento): Elemento {
    if (e.tipo === this.tipo) return e
    return { ...this.crear(maximoElemento(e), e.nombre), id: e.id }
  }

  /** Cambia el máximo repartiéndolo entre las opciones. Modifica el elemento. */
  fijarMaximo(e: Elemento, maximo: number): void {
    repartir(maximo, e.opciones.length).forEach((p, k) => { e.opciones[k].puntos = p })
  }

  /** En la hoja, si las opciones van en columnas en lugar de seguidas. */
  enColumnas(_e: Elemento): boolean { return false }

  /** Problemas que impiden usar el elemento, escritos para la persona. */
  revisar(e: Elemento): string[] {
    const r: string[] = []
    if (!e.nombre.trim()) r.push(`hay un ${this.que} sin nombre`)
    if (e.opciones.length < this.minimoOpciones) r.push(`cada ${this.que} necesita al menos ${this.minimoOpciones} opciones`)
    if (e.opciones.some((o) => !o.texto.trim())) r.push(`hay ${this.unaOpcion} sin nombre`)
    return r
  }
}

/** Opciones libres, cada una con sus puntos. */
export class ConPuntos extends TipoElemento {
  readonly tipo = 'puntos'
  readonly nombre = 'Con puntos'
  protected textosIniciales() { return ['Bien', 'Regular', 'Mal'] }

  /** Cualquier opción vale aquí: se conservan, sin las descripciones de la analítica. */
  override convertir(e: Elemento): Elemento {
    if (e.tipo === this.tipo) return e
    return { ...e, tipo: this.tipo, opciones: e.opciones.map((o) => ({ id: o.id, texto: o.texto, puntos: o.puntos })) }
  }
}

/** Criterio con niveles de logro, cada uno descrito, y un máximo que se reparte entre ellos. */
export class Analitica extends TipoElemento {
  readonly tipo = 'analitica'
  readonly nombre = 'Analítica'
  override readonly que = 'criterio'
  override readonly nombreOpcion = 'Nivel'
  override readonly unaOpcion = 'un nivel'
  override readonly conDescripcion = true
  override readonly maximoRepartible = true
  protected textosIniciales() { return ['Excelente', 'Bien', 'Regular', 'Mal'] }
  override enColumnas(e: Elemento) { return e.opciones.length <= 5 }
}

/** Se cumple o no se cumple: Sí vale el máximo y No vale 0. */
export class Cotejo extends TipoElemento {
  readonly tipo = 'cotejo'
  readonly nombre = 'Lista de cotejo'
  override readonly textosEditables = false
  override readonly opcionesVariables = false
  protected textosIniciales() { return ['Sí', 'No'] }

  override revisar(e: Elemento): string[] {
    const r = super.revisar(e)
    if (e.opciones.length > 2) r.push('en una lista de cotejo solo hay Sí y No')
    return r
  }
}

export const TIPOS: readonly TipoElemento[] = [new ConPuntos(), new Analitica(), new Cotejo()]

export const esTipo = (x: unknown): x is Tipo => TIPOS.some((t) => t.tipo === x)

export function tipoDe(x: Tipo | Elemento): TipoElemento {
  const clave = typeof x === 'string' ? x : x.tipo
  const t = TIPOS.find((t) => t.tipo === clave)
  if (!t) throw new Error(`Tipo de elemento desconocido: ${clave}`)
  return t
}
