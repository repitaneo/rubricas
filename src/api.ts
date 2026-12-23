import type { PlanFormulario } from './formulario.ts'
import type { Apartado, Correccion, Rubrica } from './modelo.ts'

export interface Leidos<T> { datos: T[]; danados: string[] }
export interface Api {
  lista(): Promise<void>
  alAbrirArchivo(fn: (a: { nombre: string; texto: string }) => void): void
  rubricas(): Promise<Leidos<Rubrica>>
  guardarRubrica(r: Rubrica): Promise<void>
  eliminarRubrica(id: string): Promise<void>
  correcciones(rubricaId: string): Promise<Leidos<Correccion>>
  guardarCorreccion(c: Correccion): Promise<void>
  eliminarCorreccion(rubricaId: string, id: string): Promise<void>
  apartados(): Promise<Leidos<Apartado>>
  guardarApartado(a: Apartado): Promise<void>
  eliminarApartado(id: string): Promise<void>
  /** Los tres devuelven null si la persona cancela. */
  exportarArchivo(nombre: string, texto: string): Promise<string | null>
  abrirArchivo(): Promise<{ nombre: string; texto: string } | null>
  /** Con `plan`, el PDF sale rellenable y suma solo en Adobe Reader. */
  exportarPdf(nombre: string, html: string, pie: string, plan?: PlanFormulario): Promise<string | null>
}

/** Sustituto en memoria para ver las pantallas en un navegador con `npm run web`. No guarda nada al cerrar. */
function enMemoria(): Api {
  const rs = new Map<string, Rubrica>(), cs = new Map<string, Correccion>(), as = new Map<string, Apartado>()
  const l = <T,>(m: Iterable<T>) => ({ datos: [...m], danados: [] })
  const w = window as any
  w.pruebas = { rs, cs, as, archivos: [] as string[], pdfs: [] as string[], entrada: null, abrir: null }
  return {
    lista: async () => {}, alAbrirArchivo: (fn) => { w.pruebas.abrir = fn },
    rubricas: async () => l(rs.values()), guardarRubrica: async (r) => void rs.set(r.id, r),
    eliminarRubrica: async (id) => { rs.delete(id); for (const c of cs.values()) if (c.rubricaId === id) cs.delete(c.id) },
    correcciones: async (id) => l([...cs.values()].filter((c) => c.rubricaId === id)),
    guardarCorreccion: async (c) => void cs.set(c.id, c), eliminarCorreccion: async (_r, id) => void cs.delete(id),
    apartados: async () => l(as.values()), guardarApartado: async (a) => void as.set(a.id, a), eliminarApartado: async (id) => void as.delete(id),
    exportarArchivo: async (n, t) => { w.pruebas.archivos.push(t); return `${n}.rubrica` },
    abrirArchivo: async () => w.pruebas.entrada,
    exportarPdf: async (n, h) => { w.pruebas.pdfs.push(h); return `${n}.pdf` },
  }
}

export const api: Api = (window as any).api ?? enMemoria()
