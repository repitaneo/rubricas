import { useMemo, useState } from 'react'
import type { Acciones } from './App.tsx'
import { nuevaRubrica, numero, repartidos, revisar, tiposDe, totalRubrica, type Apartado, type Rubrica } from './modelo.ts'
import { Dialogo } from './ui.tsx'

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

function Estado({ r }: { r: Rubrica }) {
  const avisos = revisar(r)
  const a = avisos.find((x) => x.grave) ?? avisos[0]
  if (!a) return <span className="bien">Cuadra</span>
  return <span className={a.grave ? 'error' : 'ojo'}>{a.texto}{avisos.length > 1 ? ` (y ${avisos.length - 1} más)` : ''}</span>
}

export function Biblioteca({ rubricas, apartados, acciones: x }: { rubricas: Rubrica[]; apartados: Apartado[]; acciones: Acciones }) {
  const [seccion, setSeccion] = useState<'rubricas' | 'apartados' | 'archivadas'>('rubricas')
  const [asignatura, setAsignatura] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [elegida, setElegida] = useState<string | null>(null)
  const [creando, setCreando] = useState(false)

  const activas = rubricas.filter((r) => !r.local.archivada)
  const archivadas = rubricas.filter((r) => r.local.archivada)
  const asignaturas = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of activas) if (r.asignatura.trim()) m.set(r.asignatura.trim(), (m.get(r.asignatura.trim()) ?? 0) + 1)
    return [...m].sort((a, b) => a[0].localeCompare(b[0], 'es'))
  }, [rubricas])
  const visibles = (seccion === 'archivadas' ? archivadas : activas)
    .filter((r) => !asignatura || r.asignatura.trim() === asignatura)
    .filter((r) => plano(`${r.nombre} ${r.asignatura} ${fecha(r.local.modificada)} ${new Date(r.local.modificada).toLocaleDateString('es-ES')}`).includes(plano(busca.trim())))
  const r = visibles.find((v) => v.id === elegida)
  const ver = (s: typeof seccion, a: string | null = null) => { setSeccion(s); setAsignatura(a); setElegida(null) }
  const editar = (q: Rubrica) => x.ir({ en: 'editor', id: q.id })

  return <div className="marco lados">
    <nav className="lateral" aria-label="Secciones">
      {([['rubricas', 'Rúbricas', activas.length], ['apartados', 'Apartados guardados', apartados.length], ['archivadas', 'Archivadas', archivadas.length]] as const).map(([s, t, n]) =>
        <button key={s} className="item" aria-pressed={seccion === s && !asignatura} onClick={() => ver(s)}><span>{t}</span><span>{n}</span></button>)}
      {asignaturas.length > 0 && <h2>Asignaturas</h2>}
      {asignaturas.map(([a, n]) => <button key={a} className="item" aria-pressed={asignatura === a} onClick={() => ver('rubricas', a)}><span>{a}</span><span>{n}</span></button>)}
    </nav>
    <main className="centro">
      <div className="fila"><h1 className="crece">{seccion === 'apartados' ? 'Apartados guardados' : seccion === 'archivadas' ? 'Archivadas' : asignatura ?? 'Rúbricas'}</h1>
        <button className="btn" onClick={x.abrirArchivo}>Abrir archivo de rúbrica</button>
        <button className="btn pri" onClick={() => setCreando(true)}>+ Nueva rúbrica</button></div>

      {seccion === 'apartados'
        ? apartados.length === 0
          ? <p className="vacio">Aquí aparecerán los apartados que guardes desde el editor, para reutilizarlos en otras rúbricas.</p>
          : <table><thead><tr><th>Nombre</th><th>Tipo</th><th>Elementos</th><th>Puntos</th><th><span className="oculto">Acciones</span></th></tr></thead><tbody>
            {apartados.map((a) => <tr key={a.id}><th scope="row">{a.nombre}</th><td>{tiposDe(a)}</td><td>{a.elementos.length}</td><td>{numero(repartidos(a))} de {numero(a.maximo)}</td>
              <td className="der"><button className="enlace rojo" onClick={() => x.preguntar({ titulo: `¿Eliminar «${a.nombre}»?`, texto: 'Las rúbricas que ya lo usan no cambian.', aceptar: 'Eliminar', alAceptar: () => x.eliminarApartado(a) })}>Eliminar</button></td></tr>)}
          </tbody></table>
        : <>
          <input className="busca" type="search" aria-label="Buscar rúbricas" placeholder="Buscar por nombre, asignatura o fecha" value={busca} onChange={(e) => setBusca(e.target.value)} />
          {visibles.length === 0
            ? <p className="vacio">{busca ? 'Ninguna rúbrica coincide con la búsqueda.' : seccion === 'archivadas' ? 'No hay rúbricas archivadas.' : 'Todavía no hay rúbricas. Crea la primera o abre un archivo que te hayan enviado.'}</p>
            : <table><thead><tr><th>Nombre</th><th>Asignatura</th><th>Total</th><th>Puntos</th><th>Modificada</th></tr></thead><tbody>
              {visibles.map((q) => <tr key={q.id} className={q.id === elegida ? 'sel' : ''} onClick={() => setElegida(q.id)} onDoubleClick={() => editar(q)}>
                <th scope="row"><button className="nombre" aria-pressed={q.id === elegida}>{q.nombre || 'Sin nombre'}</button>{q.local.recibida && <span className="marca">Recibida</span>}</th>
                <td>{q.asignatura}</td><td>{numero(totalRubrica(q))}</td><td><Estado r={q} /></td><td>{fecha(q.local.modificada)}</td></tr>)}
            </tbody></table>}
          {r && <div className="barra"><strong className="crece">{r.nombre || 'Sin nombre'}</strong>
            <button className="btn" onClick={() => editar(r)}>{r.local.recibida ? 'Ver' : 'Editar'}</button>
            <button className="btn pri" onClick={() => x.corregir(r)}>Corregir</button>
            <button className="btn" onClick={() => x.duplicar(r)}>Duplicar</button>
            <button className="btn" onClick={() => x.exportarArchivo(r)}>Guardar como archivo</button>
            <button className="btn" onClick={() => { x.guardar({ ...r, local: { ...r.local, archivada: !r.local.archivada } }); setElegida(null) }}>{r.local.archivada ? 'Recuperar' : 'Archivar'}</button>
            <button className="btn rojo" onClick={() => x.eliminar(r)}>Eliminar</button></div>}
        </>}
    </main>
    {creando && <Dialogo titulo="Nueva rúbrica" cerrar={() => setCreando(false)}>
      <form onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); const n = nuevaRubrica(String(d.get('nombre')).trim(), String(d.get('asignatura')).trim()); x.guardar(n); editar(n) }}>
        <label>Nombre<input name="nombre" required pattern=".*\S.*" autoFocus /></label>
        <label>Asignatura<input name="asignatura" list="asignaturas" placeholder="Opcional" /></label>
        <datalist id="asignaturas">{asignaturas.map(([a]) => <option key={a} value={a} />)}</datalist>
        <div className="fila fin"><button type="button" className="btn" onClick={() => setCreando(false)}>Cancelar</button><button className="btn pri">Crear</button></div>
      </form></Dialogo>}
  </div>
}
