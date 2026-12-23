// Guarda cada rúbrica y cada corrección en su propio archivo JSON.
import fs from 'node:fs'
import path from 'node:path'

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const comprobar = (id) => {
  if (typeof id !== 'string' || !ID.test(id)) throw new Error('Identificador no válido')
  return id
}

export function crearAlmacen(raiz) {
  const carpeta = (...p) => path.join(raiz, ...p)

  function leer(dir) {
    const datos = [], danados = []
    if (!fs.existsSync(dir)) return { datos, danados }
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue
      try { datos.push(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) } catch { danados.push(path.join(dir, f)) }
    }
    return { datos, danados }
  }
  // Escribe aparte y renombra: un corte a mitad no deja el archivo a medias.
  function escribir(ruta, dato) {
    fs.mkdirSync(path.dirname(ruta), { recursive: true })
    const tmp = `${ruta}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(dato, null, 2))
    fs.renameSync(tmp, ruta)
  }
  const rutaRubrica = (id) => carpeta('rubricas', `${comprobar(id)}.json`)
  const rutaCorreccion = (rid, id) => carpeta('correcciones', comprobar(rid), `${comprobar(id)}.json`)
  const rutaApartado = (id) => carpeta('apartados', `${comprobar(id)}.json`)

  return {
    rubricas: () => leer(carpeta('rubricas')),
    guardarRubrica: (r) => escribir(rutaRubrica(r.id), r),
    correcciones: (rid) => leer(carpeta('correcciones', comprobar(rid))),
    guardarCorreccion: (c) => escribir(rutaCorreccion(c.rubricaId, c.id), c),
    apartados: () => leer(carpeta('apartados')),
    guardarApartado: (a) => escribir(rutaApartado(a.id), a),
    // Rutas que se envían a la papelera al eliminar
    rutasRubrica: (id) => [rutaRubrica(id), carpeta('correcciones', id)].filter((p) => fs.existsSync(p)),
    rutasCorreccion: (rid, id) => [rutaCorreccion(rid, id)].filter((p) => fs.existsSync(p)),
    rutasApartado: (id) => [rutaApartado(id)].filter((p) => fs.existsSync(p)),
  }
}
