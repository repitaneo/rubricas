import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.ts'
import { Biblioteca } from './Biblioteca.tsx'
import { Corregir } from './Corregir.tsx'
import { Editor } from './Editor.tsx'
import { pdfRellenable } from './formulario.ts'
import { pie } from './hoja.ts'
import { copiarApartado, copiarRubrica, importar, leerArchivo, migrarApartado, migrarRubrica, paraArchivo, publicar, revisar, type Apartado, type Rubrica } from './modelo.ts'
import { Confirmar, type Pregunta } from './ui.tsx'

export interface Acciones {
  ir: (vista: Vista) => void
  guardar: (r: Rubrica) => void
  duplicar: (r: Rubrica) => void
  eliminar: (r: Rubrica) => void
  exportarArchivo: (r: Rubrica) => void
  exportarPdf: (r: Rubrica) => void
  corregir: (r: Rubrica) => void
  abrirArchivo: () => void
  guardarApartado: (a: Apartado) => void
  eliminarApartado: (a: Apartado) => void
  avisar: (texto: string, mal?: boolean) => void
  preguntar: (p: Pregunta) => void
  /** Ejecuta algo que puede fallar y muestra el error. */
  intentar: <T>(fn: () => Promise<T>) => Promise<T | undefined>
}
export type Vista = { en: 'biblioteca' } | { en: 'editor' | 'corregir'; id: string }

export function App() {
  const [rubricas, setRubricas] = useState<Rubrica[] | null>(null)
  const [apartados, setApartados] = useState<Apartado[]>([])
  const [vista, setVista] = useState<Vista>({ en: 'biblioteca' })
  const [aviso, setAviso] = useState<{ texto: string; mal: boolean } | null>(null)
  const [pregunta, setPregunta] = useState<Pregunta | null>(null)
  const actuales = useRef<Rubrica[]>([])
  actuales.current = rubricas ?? []

  const avisar = useCallback((texto: string, mal = false) => setAviso({ texto, mal }), [])
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), aviso.mal ? 9000 : 4500)
    return () => clearTimeout(t)
  }, [aviso])

  const intentar: Acciones['intentar'] = async (fn) => {
    try { return await fn() } catch (e) {
      avisar(String((e as Error).message).replace(/^Error invoking remote method '\w+': (Error: )?/, ''), true)
    }
  }
  const guardar = (r: Rubrica) => {
    const otras = actuales.current.filter((x) => x.id !== r.id)
    actuales.current = [r, ...otras]
    setRubricas(actuales.current)
    intentar(() => api.guardarRubrica(r))
  }
  const fijar = (r: Rubrica) => { if (!r.local.publicada) guardar(publicar(r)) }

  const recibir = (texto: string) => {
    let archivo
    try { archivo = leerArchivo(texto) } catch (e) { return avisar((e as Error).message, true) }
    const i = importar(actuales.current.find((r) => r.id === archivo.id), archivo)
    if (i.caso === 'nueva' || i.caso === 'actualizada' || i.caso === 'copia') guardar(i.rubrica)
    setVista({ en: 'corregir', id: i.rubrica.id })
    avisar({
      nueva: `«${archivo.nombre}» añadida. Ya puedes corregir.`,
      actualizada: `«${archivo.nombre}» actualizada a la versión ${archivo.version}.`,
      repetida: `Ya tenías «${archivo.nombre}» en esta misma versión.`,
      antigua: `Ya tienes una versión más nueva de «${archivo.nombre}» (la ${i.rubrica.version}). Se mantiene la tuya.`,
      copia: `Ya tenías «${archivo.nombre}» con otro contenido. La recibida se ha guardado como copia.`,
    }[i.caso])
  }
  const recibirRef = useRef(recibir)
  recibirRef.current = recibir

  useEffect(() => {
    (async () => {
      const [r, a] = await Promise.all([api.rubricas(), api.apartados()])
      actuales.current = r.datos.map((x) => migrarRubrica<Rubrica>(x)).sort((x, y) => y.local.modificada.localeCompare(x.local.modificada))
      setRubricas(actuales.current)
      setApartados(a.datos.map(migrarApartado))
      const n = r.danados.length + a.danados.length
      if (n) avisar(`No se han podido leer ${n} archivos guardados. Siguen en su carpeta, sin borrar.`, true)
      api.alAbrirArchivo((f) => recibirRef.current(f.texto))
      await api.lista()
    })().catch((e) => { setRubricas((x) => x ?? []); avisar(`No se han podido leer los datos: ${e.message}`, true) })
  }, [])

  const valida = (r: Rubrica) => {
    const grave = revisar(r).find((a) => a.grave)
    if (grave) avisar(`Antes hay que corregir esto. ${grave.texto}.`, true)
    return !grave
  }

  const acciones: Acciones = {
    ir: setVista, guardar, avisar, preguntar: setPregunta, intentar,
    duplicar: (r) => { const c = copiarRubrica(r); guardar(c); setVista({ en: 'editor', id: c.id }) },
    eliminar: (r) => setPregunta({
      titulo: `¿Eliminar «${r.nombre || 'Sin nombre'}»?`, texto: 'La rúbrica y todas sus correcciones irán a la papelera del ordenador.', aceptar: 'Eliminar',
      alAceptar: () => intentar(async () => {
        await api.eliminarRubrica(r.id)
        actuales.current = actuales.current.filter((x) => x.id !== r.id)
        setRubricas(actuales.current)
      }),
    }),
    exportarArchivo: (r) => { if (valida(r)) intentar(async () => {
      const n = await api.exportarArchivo(r.nombre, JSON.stringify(paraArchivo(r), null, 2))
      if (n) { fijar(r); avisar(`Guardada como «${n}». Ya puedes enviarla.`) }
    }) },
    exportarPdf: (r) => { if (valida(r)) intentar(async () => {
      const { html, plan } = pdfRellenable(r)
      const n = await api.exportarPdf(r.nombre, html, pie(r), plan)
      if (n) { fijar(r); avisar(`PDF guardado como «${n}».`) }
    }) },
    corregir: (r) => { if (valida(r)) setVista({ en: 'corregir', id: r.id }) },
    abrirArchivo: () => intentar(async () => { const f = await api.abrirArchivo(); if (f) recibir(f.texto) }),
    guardarApartado: (a) => {
      const c = copiarApartado(a)
      setApartados((x) => [...x, c])
      intentar(() => api.guardarApartado(c))
      avisar(`«${a.nombre}» guardado para usarlo en otras rúbricas.`)
    },
    eliminarApartado: (a) => intentar(async () => { await api.eliminarApartado(a.id); setApartados((x) => x.filter((y) => y.id !== a.id)) }),
  }

  if (!rubricas) return null
  const r = vista.en === 'biblioteca' ? undefined : rubricas.find((x) => x.id === vista.id)
  return <>
    {!r ? <Biblioteca rubricas={rubricas} apartados={apartados} acciones={acciones} />
      : vista.en === 'editor' ? <Editor key={r.id} rubrica={r} apartados={apartados} acciones={acciones} />
      : <Corregir key={r.id} rubrica={r} acciones={acciones} fijar={fijar} />}
    <div role="status" className="avisos">{aviso && <div className={aviso.mal ? 'aviso mal' : 'aviso'}><span>{aviso.texto}</span><button aria-label="Cerrar aviso" onClick={() => setAviso(null)}>×</button></div>}</div>
    {pregunta && <Confirmar p={pregunta} cerrar={() => setPregunta(null)} />}
  </>
}
