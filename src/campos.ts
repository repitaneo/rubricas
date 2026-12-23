// Nombres de los campos del PDF rellenable. Los usan la hoja (que marca dónde va cada campo)
// y el formulario (que dice qué es cada campo). Adobe trata el punto como separador de
// jerarquía, así que los nombres usan guiones bajos.

/**
 * La hoja marca cada campo con un enlace a esta dirección. Al imprimir, Chromium convierte el
 * enlace en una anotación con su posición exacta, y `electron/rellenable.mjs` la sustituye por
 * el campo. Debe coincidir con la de ese archivo.
 */
export const URL_CAMPO = 'https://campo.rubricas.invalid/'

export const CAMPO = {
  codigo: 'codigo',
  corrector: 'corrector',
  total: 'total',
  guardar: 'guardar',
  nota: (apartado: number) => `nota_${apartado}`,
  elemento: (apartado: number, elemento: number) => `el_${apartado}_${elemento}`,
  observaciones: (apartado: number, elemento: number) => `obs_${apartado}_${elemento}`,
  /** Valor de una opción dentro de su grupo. */
  opcion: (opcion: number) => `o${opcion}`,
}

/** Dirección del enlace que marca un campo, o una de las opciones de un grupo. */
export const enlaceCampo = (nombre: string, opcion?: string) => `${URL_CAMPO}${nombre}${opcion ? `/${opcion}` : ''}`
