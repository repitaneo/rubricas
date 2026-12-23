import { useEffect, useState } from 'react'
import { api } from './api.ts'
import type { Acciones } from './App.tsx'
import { pdfRellenable } from './formulario.ts'
import { pie } from './hoja.ts'
import { limpiarCodigo, migrarCorreccion, nota, notaApartado, nuevaCorreccion, numero, revisarCodigo, sinMarcar, totalRubrica, type Correccion, type Rubrica } from './modelo.ts'

const recordado = () => { try { return localStorage.getItem('corrector') ?? '' } catch { return '' } }

export function Corregir({ rubrica: r, acciones: x, fijar }: { rubrica: Rubrica; acciones: Acciones; fijar: (r: Rubrica) => void }) {
  const [lista, setLista] = useState<Correccion[] | null>(null)
  const [c, setC] = useState<Correccion>(() => nuevaCorreccion(r, recordado()))

  useEffect(() => { x.intentar(async () => {
    const l = await api.correcciones(r.id)
    setLista(l.datos.map(migrarCorreccion).sort((p, q) => q.creada.localeCompare(p.creada)))
    if (l.danados.length) x.avisar(`No se han podido leer ${l.danados.length} correcciones. Siguen en su carpeta, sin borrar.`, true)
  }) }, [])

  // La corrección se guarda sola desde el primer cambio.
  const cambiar = (p: Partial<Correccion>) => {
    const n = { ...c, ...p, modificada: new Date().toISOString() }
    setC(n)
    setLista((l) => (l!.some((q) => q.id === n.id) ? l!.map((q) => (q.id === n.id ? n : q)) : [n, ...l!]))
    fijar(r)
    x.intentar(() => api.guardarCorreccion(n))
  }
  const nueva = () => { setC(nuevaCorreccion(r, c.corrector || recordado())); document.querySelector('main')?.scrollTo(0, 0); document.getElementById('codigo')?.focus() }

  if (!lista) return null
  const faltan = sinMarcar(c)
  const codigo = revisarCodigo(c.codigo)
  const repetido = c.codigo && lista.some((q) => q.id !== c.id && q.codigo === c.codigo && q.corrector.trim() === c.corrector.trim())
  const guardada = lista.some((q) => q.id === c.id)

  return <div className="marco">
    <header>
      <button className="btn" onClick={() => x.ir({ en: 'biblioteca' })}>‹ Biblioteca</button>
      <h1>Corregir: {r.nombre}</h1>
      <span className="gris crece">Versión {c.rubrica.version}{guardada ? ' · guardado' : ''}{c.rubrica.version !== r.version ? ` (la actual es la ${r.version})` : ''}</span>
      <button className="btn" onClick={() => x.ir({ en: 'editor', id: r.id })}>{r.local.recibida ? 'Ver rúbrica' : 'Editar rúbrica'}</button>
      <button className="btn" onClick={() => x.exportarPdf(r)}>PDF en blanco</button>
      <button className="btn" disabled={!guardada} onClick={() => x.intentar(async () => {
        const { html, plan } = pdfRellenable(c.rubrica, c)
        const n = await api.exportarPdf(c.codigo || `${c.rubrica.nombre} - sin código`, html, pie(c.rubrica), plan)
        if (n) x.avisar(`PDF guardado como «${n}».`)
      })}>PDF de esta corrección</button>
    </header>
    <div className="lados tres">
      <nav className="lateral" aria-label="Correcciones guardadas">
        <h2>Correcciones guardadas</h2>
        <button className="btn" onClick={nueva}>+ Nueva corrección</button>
        {lista.length === 0 && <p className="gris pequeno">Se guardan solas en cuanto empieces a marcar.</p>}
        {lista.map((q) => { const f = sinMarcar(q); return <button key={q.id} className="item" aria-pressed={q.id === c.id} onClick={() => setC(q)}><span className="fuerte">{q.codigo || 'Sin código'}</span><span>{f ? 'Sin terminar' : numero(nota(q))}</span></button> })}
      </nav>
      <main className="centro">
        <div className="fila arriba">
          <label className="crece">DNI o plica<input id="codigo" className="codigo" autoComplete="off" spellCheck={false} value={c.codigo} aria-describedby="pista" onChange={(e) => cambiar({ codigo: limpiarCodigo(e.target.value) })} />
            <span id="pista" className={c.codigo && (!codigo.ok || repetido) ? 'error pequeno' : 'gris pequeno'}>{repetido ? 'Ya hay otra corrección con este código' : codigo.texto}</span></label>
          <label className="crece2">Corrector/a<input value={c.corrector} placeholder="Nombre y apellidos" onChange={(e) => { try { localStorage.setItem('corrector', e.target.value) } catch { /* sin recordar */ } cambiar({ corrector: e.target.value }) }} /></label>
        </div>
        {c.rubrica.apartados.map((a) => <section key={a.id} className="apartado">
          <h2><span>{a.nombre}</span><span>{numero(notaApartado(c, a))} / {numero(a.maximo)}</span></h2>
          {a.elementos.map((e) => <div key={e.id} className="marcar" role="group" aria-label={e.nombre}>
            <span className="fuerte nom">{e.nombre}</span>
            <div className="marcas">
              {e.opciones.map((o) => { const si = c.marcas[e.id] === o.id; return <button key={o.id} className="marca-op" aria-pressed={si} onClick={() => {
                const m = { ...c.marcas }
                if (si) delete m[e.id]; else m[e.id] = o.id
                cambiar({ marcas: m })
              }}><span>{o.texto} <strong>{numero(o.puntos)}</strong></span>{o.descripcion && <small>{o.descripcion}</small>}</button> })}
              <textarea rows={1} placeholder="Observaciones" aria-label={`Observaciones de ${e.nombre}`} value={c.observaciones[e.id] ?? ''} onChange={(ev) => cambiar({ observaciones: { ...c.observaciones, [e.id]: ev.target.value } })} />
            </div></div>)}
        </section>)}
      </main>
      <aside className="resultado" aria-label="Resultado">
        <div><strong>Nota</strong><div className="nota" aria-live="polite">{numero(nota(c))}<span> / {numero(totalRubrica(c.rubrica))}</span></div></div>
        <div className={`caja ${faltan ? 'ojo' : 'bien'}`}><strong>{faltan === 0 ? 'Todo corregido' : faltan === 1 ? 'Falta 1 elemento por marcar' : `Faltan ${faltan} elementos por marcar`}</strong></div>
        <button className="btn pri alto" disabled={!guardada} onClick={nueva}>Guardar y corregir otro</button>
        {guardada && <button className="enlace" onClick={() => cambiar({ marcas: {} })}>Borrar marcas</button>}
        {guardada && <button className="enlace rojo" onClick={() => x.preguntar({ titulo: '¿Eliminar esta corrección?', texto: `La corrección de ${c.codigo || 'este examen'} irá a la papelera del ordenador.`, aceptar: 'Eliminar', alAceptar: () => x.intentar(async () => {
          await api.eliminarCorreccion(r.id, c.id); setLista((l) => l!.filter((q) => q.id !== c.id)); nueva()
        }) })}>Eliminar corrección</button>}
      </aside>
    </div>
  </div>
}
