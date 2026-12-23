// Modelo de datos y reglas. No depende de la pantalla ni de Electron.

import { ahora, cent, clonar, nuevoId, numero, sumar } from './basicos.ts'
import { esTipo, maximoElemento, tipoDe, type Elemento, type Tipo } from './tipos.ts'

export * from './basicos.ts'
export * from './tipos.ts'

/** Formato de los archivos. Súbelo si cambia su forma y añade la conversión en `migrarRubrica`. */
export const FORMATO = 2

export interface Apartado { id: string; nombre: string; maximo: number; elementos: Elemento[] }
/** Lo que viaja en el archivo .rubrica: solo la estructura, nunca correcciones. */
export interface RubricaArchivo {
  formato: typeof FORMATO
  clase: 'rubrica'
  id: string
  nombre: string
  asignatura: string
  version: number
  apartados: Apartado[]
}
export interface Rubrica extends RubricaArchivo {
  /** Datos de este ordenador, que no se exportan. */
  local: { creada: string; modificada: string; archivada: boolean; recibida: boolean; publicada: boolean }
}
export interface Correccion {
  formato: typeof FORMATO
  clase: 'correccion'
  id: string
  rubricaId: string
  /** Copia de la rúbrica con la que se corrigió: si luego cambia, esta nota no se altera. */
  rubrica: RubricaArchivo
  codigo: string
  corrector: string
  marcas: Record<string, string>
  observaciones: Record<string, string>
  creada: string
  modificada: string
}

// ---------- Creación ----------
export const nuevoElemento = (tipo: Tipo = 'puntos', maximo = 1): Elemento => tipoDe(tipo).crear(maximo)

export const nuevoApartado = (): Apartado => ({ id: nuevoId(), nombre: '', maximo: 1, elementos: [nuevoElemento()] })

export function nuevaRubrica(nombre: string, asignatura = ''): Rubrica {
  return {
    formato: FORMATO, clase: 'rubrica', id: nuevoId(), nombre, asignatura, version: 1, apartados: [nuevoApartado()],
    local: { creada: ahora(), modificada: ahora(), archivada: false, recibida: false, publicada: false },
  }
}

export function copiarElemento(e: Elemento): Elemento {
  return { ...clonar(e), id: nuevoId(), opciones: e.opciones.map((o) => ({ ...o, id: nuevoId() })) }
}
export function copiarApartado(a: Apartado): Apartado {
  return { ...clonar(a), id: nuevoId(), elementos: a.elementos.map(copiarElemento) }
}
export function copiarRubrica(r: RubricaArchivo, nombre = `${r.nombre} (copia)`): Rubrica {
  return { ...nuevaRubrica(nombre, r.asignatura), apartados: r.apartados.map(copiarApartado) }
}

// ---------- Cálculos ----------
export const repartidos = (a: Apartado) => sumar(a.elementos.map(maximoElemento))
export const totalRubrica = (r: { apartados: Apartado[] }) => sumar(r.apartados.map((a) => a.maximo))
/** Los tipos que usa un apartado, para mostrarlos en una lista. */
export const tiposDe = (a: Apartado) => [...new Set(a.elementos.map((e) => tipoDe(e).nombre))].join(', ')

export interface Aviso { grave: boolean; texto: string; apartado?: string }

export function revisarApartado(a: Apartado): Aviso[] {
  const donde = a.nombre.trim() || 'Apartado sin nombre'
  const aviso = (grave: boolean, texto: string): Aviso => ({ grave, texto, apartado: a.id })
  const r: Aviso[] = []
  if (!a.nombre.trim()) r.push(aviso(true, 'Hay un apartado sin nombre'))
  if (!a.elementos.length) r.push(aviso(true, `${donde}: no tiene elementos`))
  const problemas = new Set(a.elementos.flatMap((e) => tipoDe(e).revisar(e)))
  for (const p of problemas) r.push(aviso(true, `${donde}: ${p}`))
  const dif = cent(repartidos(a)) - cent(a.maximo)
  if (dif > 0) r.push(aviso(true, `${donde}: se pasa ${numero(dif / 100)}`))
  if (dif < 0 && a.elementos.length) r.push(aviso(false, `${donde}: falta repartir ${numero(-dif / 100)}`))
  return r
}
export function revisar(r: RubricaArchivo): Aviso[] {
  const avisos = r.apartados.flatMap(revisarApartado)
  if (!r.nombre.trim()) avisos.unshift({ grave: true, texto: 'La rúbrica no tiene nombre' })
  if (!r.apartados.length) avisos.push({ grave: true, texto: 'La rúbrica no tiene apartados' })
  return avisos
}

// ---------- Versiones ----------
/**
 * Una versión queda fijada al exportarla o al usarla para corregir.
 * El primer cambio posterior abre la versión siguiente.
 */
export function editar(r: Rubrica, cambio: (r: Rubrica) => void): Rubrica {
  const n = clonar(r)
  cambio(n)
  if (r.local.publicada) { n.version = r.version + 1; n.local.publicada = false }
  n.local.modificada = ahora()
  return n
}
export const publicar = (r: Rubrica): Rubrica => ({ ...r, local: { ...r.local, publicada: true } })

// ---------- Formatos anteriores ----------
// Se aplican a todo lo que se lee: archivos recibidos y datos guardados en este ordenador.
// Lo que no reconocen lo dejan como está, para que la comprobación posterior lo rechace.

/** Formato 1: el tipo era del apartado y valía para todos sus elementos. Desde el 2, cada elemento tiene el suyo. */
export function migrarApartado(a: any): Apartado {
  if (!a || typeof a !== 'object' || !('tipo' in a)) return a
  const { tipo, niveles: _niveles, ...resto } = a
  if (!Array.isArray(resto.elementos)) return resto
  return {
    ...resto,
    elementos: resto.elementos.map((e: any) => (e && typeof e === 'object' ? { id: e.id, tipo: e.tipo ?? tipo, nombre: e.nombre, opciones: e.opciones } : e)),
  }
}
export function migrarRubrica<T extends RubricaArchivo>(d: any): T {
  if (d?.formato !== 1 || !Array.isArray(d.apartados)) return d
  return { ...d, formato: FORMATO, apartados: d.apartados.map(migrarApartado) }
}
export function migrarCorreccion(c: any): Correccion {
  if (c?.formato !== 1) return c
  return { ...c, formato: FORMATO, rubrica: migrarRubrica(c.rubrica) }
}

// ---------- Archivo .rubrica ----------
export function paraArchivo(r: RubricaArchivo): RubricaArchivo {
  const { formato, clase, id, nombre, asignatura, version, apartados } = r
  return clonar({ formato, clase, id, nombre, asignatura, version, apartados })
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Lee y comprueba un archivo recibido, de este formato o de uno anterior. Lanza un Error con un mensaje para la persona. */
export function leerArchivo(texto: string): RubricaArchivo {
  const mal = (m: string): never => { throw new Error(m) }
  let d: any
  try { d = JSON.parse(texto) } catch { mal('El archivo está dañado o no es una rúbrica.') }
  if (!d || typeof d !== 'object' || d.clase !== 'rubrica') mal('Este archivo no es una rúbrica.')
  if (typeof d.formato === 'number' && d.formato > FORMATO) mal('Esta rúbrica se creó con una versión más nueva de la app. Actualízala para abrirla.')
  d = migrarRubrica(d)
  const vistos = new Set<string>()
  const ident = (x: any) => {
    if (typeof x !== 'string' || !UUID.test(x) || vistos.has(x)) mal('El archivo está incompleto o se ha modificado a mano.')
    vistos.add(x); return x as string
  }
  const txt = (x: any) => (typeof x === 'string' ? x : mal('Al archivo le faltan textos.')) as string
  const pts = (x: any) => (typeof x === 'number' && isFinite(x) && x >= 0 && x < 10000 ? cent(x) / 100 : mal('Hay una puntuación que no es válida.')) as number
  const lista = (x: any) => (Array.isArray(x) ? x : mal('El archivo está incompleto.')) as any[]
  if (d.formato !== FORMATO || !Number.isInteger(d.version) || d.version < 1) mal('El archivo está incompleto.')
  const r: RubricaArchivo = {
    formato: FORMATO, clase: 'rubrica', id: ident(d.id), nombre: txt(d.nombre), asignatura: typeof d.asignatura === 'string' ? d.asignatura : '',
    version: d.version,
    apartados: lista(d.apartados).map((a): Apartado => ({
      id: ident(a?.id), nombre: txt(a.nombre), maximo: pts(a.maximo),
      elementos: lista(a.elementos).map((e): Elemento => {
        const id = ident(e?.id)
        if (!esTipo(e.tipo)) mal('La rúbrica usa un tipo de elemento que esta versión de la app no conoce.')
        return {
          id, tipo: e.tipo, nombre: txt(e.nombre),
          opciones: lista(e.opciones).map((o) => ({
            id: ident(o?.id), texto: txt(o.texto), puntos: pts(o.puntos),
            ...(typeof o.descripcion === 'string' && o.descripcion ? { descripcion: o.descripcion } : {}),
          })),
        }
      }),
    })),
  }
  const grave = revisar(r).find((a) => a.grave)
  if (grave) mal(`La rúbrica tiene un error. ${grave.texto}.`)
  return r
}

export type Importacion =
  | { caso: 'nueva' | 'actualizada' | 'copia'; rubrica: Rubrica }
  | { caso: 'repetida' | 'antigua'; rubrica: Rubrica }

/** Decide qué hacer con una rúbrica recibida sin perder nunca lo que ya había. */
export function importar(existente: Rubrica | undefined, r: RubricaArchivo): Importacion {
  const recibida = (): Rubrica => ({
    ...r, local: { creada: existente?.local.creada ?? ahora(), modificada: ahora(), archivada: false, recibida: true, publicada: true },
  })
  if (!existente) return { caso: 'nueva', rubrica: recibida() }
  if (JSON.stringify(paraArchivo(existente)) === JSON.stringify(paraArchivo(r))) return { caso: 'repetida', rubrica: existente }
  if (existente.local.recibida && r.version > existente.version) return { caso: 'actualizada', rubrica: recibida() }
  if (r.version < existente.version) return { caso: 'antigua', rubrica: existente }
  return { caso: 'copia', rubrica: copiarRubrica(r) }
}

// ---------- Correcciones ----------
export function nuevaCorreccion(r: RubricaArchivo, corrector: string): Correccion {
  return {
    formato: FORMATO, clase: 'correccion', id: nuevoId(), rubricaId: r.id, rubrica: paraArchivo(r), codigo: '', corrector,
    marcas: {}, observaciones: {}, creada: ahora(), modificada: ahora(),
  }
}
const puntosMarcados = (c: Correccion, e: Elemento) => e.opciones.find((o) => o.id === c.marcas[e.id])?.puntos
export const notaApartado = (c: Correccion, a: Apartado) => sumar(a.elementos.map((e) => puntosMarcados(c, e) ?? 0))
export const nota = (c: Correccion) => sumar(c.rubrica.apartados.map((a) => notaApartado(c, a)))
export const sinMarcar = (c: Correccion) =>
  c.rubrica.apartados.flatMap((a) => a.elementos).filter((e) => puntosMarcados(c, e) === undefined).length

export const limpiarCodigo = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9)

export function revisarCodigo(c: string): { ok: boolean; texto: string } {
  if (!c) return { ok: false, texto: 'DNI (8 números y letra) o plica (5 caracteres)' }
  if (/^[A-Z0-9]{5}$/.test(c)) return { ok: true, texto: 'Plica' }
  const m = /^([XYZ]\d{7}|\d{8})([A-Z])$/.exec(c)
  if (!m) return { ok: false, texto: 'No tiene formato de DNI ni de plica' }
  const n = Number(m[1].replace('X', '0').replace('Y', '1').replace('Z', '2'))
  if ('TRWAGMYFPDXBNJZSQVHLCKE'[n % 23] !== m[2]) return { ok: false, texto: 'La letra no corresponde a ese número' }
  return { ok: true, texto: /^[XYZ]/.test(c) ? 'NIE' : 'DNI' }
}
