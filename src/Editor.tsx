import { useEffect, useRef, useState } from 'react'
import type { Acciones } from './App.tsx'
import { hoja } from './hoja.ts'
import {
  clonar, copiarApartado, copiarElemento, editar, maximoElemento, nuevaOpcion, nuevoApartado, nuevoElemento, numero, repartidos,
  revisar, revisarApartado, sumar, tipoDe, TIPOS, totalRubrica, type Apartado, type Elemento, type Rubrica,
} from './modelo.ts'
import { BotonIcono, Puntos, VistaPrevia } from './ui.tsx'

type Contenido = Pick<Rubrica, 'nombre' | 'asignatura' | 'apartados'>
const contenido = ({ nombre, asignatura, apartados }: Rubrica): Contenido => clonar({ nombre, asignatura, apartados })
const mover = <T,>(l: T[], i: number, a: number) => { const [e] = l.splice(i, 1); l.splice(a, 0, e) }

export function Editor({ rubrica: r, apartados, acciones: x }: { rubrica: Rubrica; apartados: Apartado[]; acciones: Acciones }) {
  const [sel, setSel] = useState(r.apartados[0]?.id)
  const [pasado, setPasado] = useState<Contenido[]>([])
  const [futuro, setFuturo] = useState<Contenido[]>([])
  const ultimo = useRef({ marca: '', hora: 0 })
  const fija = r.local.recibida

  /** `marca` agrupa las pulsaciones seguidas en un mismo campo en un solo paso de deshacer. */
  const cambiar = (fn: (r: Rubrica) => void, marca = '') => {
    if (fija) return
    const t = Date.now()
    if (!marca || marca !== ultimo.current.marca || t - ultimo.current.hora > 1200) setPasado((p) => [...p.slice(-99), contenido(r)])
    ultimo.current = { marca, hora: t }
    setFuturo([])
    x.guardar(editar(r, fn))
  }
  const saltar = (de: Contenido[], setDe: typeof setPasado, setA: typeof setPasado) => {
    const c = de.at(-1)
    if (!c) return
    ultimo.current.marca = ''
    setDe(de.slice(0, -1)); setA((l) => [...l, contenido(r)])
    x.guardar(editar(r, (n) => { Object.assign(n, clonar(c)) }))
  }
  const deshacer = () => saltar(pasado, setPasado, setFuturo)
  const rehacer = () => saltar(futuro, setFuturo, setPasado)
  const teclas = useRef({ deshacer, rehacer })
  teclas.current = { deshacer, rehacer }
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || document.querySelector('dialog[open]')) return
      const k = e.key.toLowerCase()
      if (k !== 'z' && k !== 'y') return
      e.preventDefault()
      if (k === 'y' || e.shiftKey) teclas.current.rehacer(); else teclas.current.deshacer()
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [])

  const i = Math.max(0, r.apartados.findIndex((a) => a.id === sel))
  const a = r.apartados[i] as Apartado | undefined
  const avisos = revisar(r)
  const enA = (fn: (a: Apartado) => void, marca = '') => cambiar((n) => fn(n.apartados[i]), marca && `${a!.id}${marca}`)
  const anadir = (n: Apartado) => { cambiar((q) => { q.apartados.push(n) }); setSel(n.id) }

  return <div className="marco">
    <header>
      <button className="btn" onClick={() => x.ir({ en: 'biblioteca' })}>‹ Biblioteca</button>
      <input className="titulo" aria-label="Nombre de la rúbrica" placeholder="Nombre de la rúbrica" value={r.nombre} disabled={fija} onChange={(e) => cambiar((n) => { n.nombre = e.target.value }, 'nombre')} />
      <input className="asig" aria-label="Asignatura" placeholder="Asignatura" value={r.asignatura} disabled={fija} onChange={(e) => cambiar((n) => { n.asignatura = e.target.value }, 'asignatura')} />
      <span className="gris crece">Versión {r.version} · guardado</span>
      <button className="btn" onClick={deshacer} disabled={!pasado.length}>Deshacer</button>
      <button className="btn" onClick={rehacer} disabled={!futuro.length}>Rehacer</button>
      <button className="btn" onClick={() => x.corregir(r)}>Corregir</button>
      <button className="btn" onClick={() => x.exportarArchivo(r)}>Guardar como archivo</button>
      <button className="btn pri" onClick={() => x.exportarPdf(r)}>Exportar PDF</button>
    </header>
    {fija && <div className="franja"><span>Esta rúbrica la has recibido, y no se puede cambiar para que todos corrijáis con la misma.</span><button className="btn" onClick={() => x.duplicar(r)}>Crear una copia editable</button></div>}
    <div className="lados tres">
      <nav className="lateral" aria-label="Estructura de la rúbrica">
        <h2>Estructura</h2>
        {r.apartados.map((p, n) => {
          const mal = revisarApartado(p).some((v) => v.grave)
          return <div key={p.id} className="rama">
            <button className="item fuerte" aria-pressed={p === a} onClick={() => setSel(p.id)}><span>{p.nombre || `Apartado ${n + 1}`}</span><span>{mal && <span className="punto" title="Hay algo que corregir" />}{numero(p.maximo)}</span></button>
            {p.elementos.map((e) => <div key={e.id} className="hoja-arbol"><span>{e.nombre || 'Sin nombre'}</span><span>{numero(maximoElemento(e))}</span></div>)}
          </div>
        })}
        {!fija && <button className="enlace" onClick={() => anadir(nuevoApartado())}>+ Añadir apartado</button>}
        {!fija && apartados.length > 0 && <select className="btn" aria-label="Añadir un apartado guardado" value="" onChange={(e) => { const g = apartados.find((p) => p.id === e.target.value); if (g) anadir(copiarApartado(g)) }}>
          <option value="">+ Apartado guardado…</option>{apartados.map((p) => <option key={p.id} value={p.id}>{p.nombre} ({numero(p.maximo)})</option>)}</select>}
        <div className="total"><span>Total del ejercicio</span><strong>{numero(totalRubrica(r))}</strong></div>
      </nav>
      <main className="centro">
        {!a ? <p className="vacio">La rúbrica no tiene apartados. Añade el primero desde la columna de la izquierda.</p> : <fieldset disabled={fija} key={a.id}>
          <div className="fila abajo">
            <label className="crece">Apartado<input className="grande" value={a.nombre} placeholder="Por ejemplo, Presentación" onChange={(e) => enA((n) => { n.nombre = e.target.value }, 'nombre')} /></label>
            <label>Máximo<Puntos clase="grande" etiqueta="Máximo del apartado" valor={a.maximo} cambiar={(v) => enA((n) => { n.maximo = v }, 'max')} /></label>
            <div className="iconos">
              <BotonIcono tipo="arriba" etiqueta="Subir apartado" inactivo={i === 0} alPulsar={() => cambiar((n) => mover(n.apartados, i, i - 1))} />
              <BotonIcono tipo="abajo" etiqueta="Bajar apartado" inactivo={i === r.apartados.length - 1} alPulsar={() => cambiar((n) => mover(n.apartados, i, i + 1))} />
              <BotonIcono tipo="duplicar" etiqueta="Duplicar apartado" alPulsar={() => { const c = copiarApartado(a); cambiar((n) => { n.apartados.splice(i + 1, 0, c) }); setSel(c.id) }} />
              <BotonIcono tipo="guardar" etiqueta="Guardar apartado para otras rúbricas" inactivo={!a.nombre.trim()} alPulsar={() => x.guardarApartado(a)} />
              <BotonIcono tipo="borrar" etiqueta="Eliminar apartado" alPulsar={() => { cambiar((n) => { n.apartados.splice(i, 1) }); setSel(r.apartados[i + 1]?.id ?? r.apartados[i - 1]?.id) }} />
            </div>
          </div>
          <Control a={a} />
          {a.elementos.map((e, j) => <FilaElemento key={e.id} e={e} j={j} cuantos={a.elementos.length} enA={enA} />)}
          {/* El nuevo elemento toma el tipo del último, que suele ser lo que se quiere al ir añadiendo. */}
          <button className="btn" onClick={() => enA((n) => { n.elementos.push(nuevoElemento(n.elementos.at(-1)?.tipo, Math.max(0, sumar([n.maximo, -repartidos(n)])) || 1)) })}>+ Añadir elemento</button>
        </fieldset>}
      </main>
      <aside className="previa" aria-label="Vista previa del PDF">
        <strong>Vista previa del PDF</strong>
        {avisos.some((v) => v.grave) && <div className="caja mal"><strong>Antes de exportar o corregir</strong>{avisos.filter((v) => v.grave).map((v, n) => <span key={n}>{v.texto}</span>)}</div>}
        <VistaPrevia html={hoja(r)} />
      </aside>
    </div>
  </div>
}

function Control({ a }: { a: Apartado }) {
  const suma = repartidos(a), dif = sumar([suma, -a.maximo])
  const partes = a.elementos.map((e) => numero(maximoElemento(e))).join(' + ')
  return <div role="status" className={`caja linea ${dif > 0 ? 'mal' : dif < 0 ? 'ojo' : 'bien'}`}><strong>{numero(suma)} de {numero(a.maximo)} puntos repartidos</strong>
    <span>{dif > 0 ? `Se pasa ${numero(dif)}. Baja algún elemento o sube el máximo.` : dif < 0 ? `Falta repartir ${numero(-dif)}. Nadie podría sacar el máximo.` : `${a.elementos.length > 1 ? `${partes}. ` : ''}El apartado cuadra.`}</span></div>
}

type EnA = (fn: (a: Apartado) => void, marca?: string) => void

/** Un elemento del apartado. Lo que se puede editar lo decide su tipo. */
function FilaElemento({ e, j, cuantos, enA }: { e: Elemento; j: number; cuantos: number; enA: EnA }) {
  const t = tipoDe(e)
  const enE = (fn: (e: Elemento) => void, marca = '') => enA((n) => fn(n.elementos[j]), marca && `${e.id}${marca}`)
  const max = maximoElemento(e)
  const n = e.opciones.length
  return <section className="elemento" aria-label={e.nombre || `${t.que} ${j + 1}`}>
    <div className="fila">
      <input className="crece fuerte" aria-label={`Nombre del ${t.que}`} placeholder={`Nombre del ${t.que}`} value={e.nombre} onChange={(ev) => enE((q) => { q.nombre = ev.target.value }, 'nombre')} />
      {t.maximoRepartible
        ? <label className="enlinea">máx.<Puntos etiqueta={`Máximo del ${t.que}`} valor={max} cambiar={(v) => enE((q) => t.fijarMaximo(q, v), 'max')} /></label>
        : <span className="gris">máx. {numero(max)}</span>}
      <div className="iconos">
        <BotonIcono tipo="arriba" etiqueta={`Subir ${t.que}`} inactivo={j === 0} alPulsar={() => enA((p) => mover(p.elementos, j, j - 1))} />
        <BotonIcono tipo="abajo" etiqueta={`Bajar ${t.que}`} inactivo={j === cuantos - 1} alPulsar={() => enA((p) => mover(p.elementos, j, j + 1))} />
        <BotonIcono tipo="duplicar" etiqueta={`Duplicar ${t.que}`} alPulsar={() => enA((p) => { p.elementos.splice(j + 1, 0, copiarElemento(e)) })} />
        <BotonIcono tipo="borrar" etiqueta={`Eliminar ${t.que}`} alPulsar={() => enA((p) => { p.elementos.splice(j, 1) })} />
      </div>
    </div>
    <div className="segmentos pequenos" role="group" aria-label={`Tipo del ${t.que}`}>{TIPOS.map((otro) =>
      <button key={otro.tipo} aria-pressed={otro === t} onClick={() => otro !== t && enA((p) => { p.elementos[j] = otro.convertir(p.elementos[j]) })}>{otro.nombre}</button>)}</div>
    <div className="opciones">{e.opciones.map((o, k) => <div className={t.conDescripcion ? 'opcion nivel' : 'opcion'} key={o.id}>
      {t.textosEditables
        ? <input aria-label={`${t.nombreOpcion} ${k + 1}`} placeholder={t.nombreOpcion} value={o.texto} onChange={(ev) => enE((q) => { q.opciones[k].texto = ev.target.value }, `t${k}`)} />
        : <span className="fijo">{o.texto}</span>}
      <Puntos etiqueta={`Puntos de ${o.texto || `${t.unaOpcion} ${k + 1}`}`} valor={o.puntos} cambiar={(v) => enE((q) => { q.opciones[k].puntos = v }, `p${k}`)} />
      {t.opcionesVariables && <BotonIcono tipo="borrar" etiqueta={`Quitar ${o.texto || t.unaOpcion}`} inactivo={n <= t.minimoOpciones} alPulsar={() => enE((q) => { q.opciones.splice(k, 1) })} />}
      {t.conDescripcion && <textarea rows={2} aria-label={`Descripción de ${o.texto}`} placeholder="Qué se espera (opcional)" value={o.descripcion ?? ''} onChange={(ev) => enE((q) => { q.opciones[k].descripcion = ev.target.value }, `d${k}`)} />}
    </div>)}</div>
    {t.opcionesVariables && <button className="enlace" onClick={() => enE((q) => { q.opciones.push(nuevaOpcion()) })}>+ {t.nombreOpcion}</button>}
  </section>
}
