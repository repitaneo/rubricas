import { useEffect, useRef, useState, type ReactNode } from 'react'
import { leerNumero, numero } from './modelo.ts'

/** Campo de puntos: admite coma o punto y solo avisa del cambio cuando el número es válido. */
export function Puntos({ valor, cambiar, etiqueta, clase = '' }: { valor: number; cambiar: (n: number) => void; etiqueta: string; clase?: string }) {
  const [texto, setTexto] = useState(numero(valor))
  const mal = leerNumero(texto) === null
  useEffect(() => { if (leerNumero(texto) !== valor) setTexto(numero(valor)) }, [valor])
  return <input className={`pts ${clase}`} inputMode="decimal" aria-label={etiqueta} aria-invalid={mal} value={texto}
    title={mal ? 'Escribe un número, por ejemplo 0,5' : undefined}
    onChange={(e) => { setTexto(e.target.value); const n = leerNumero(e.target.value); if (n !== null && n !== valor) cambiar(n) }}
    onBlur={() => setTexto(numero(valor))} />
}

export function Icono({ tipo }: { tipo: 'arriba' | 'abajo' | 'duplicar' | 'guardar' | 'borrar' }) {
  const d = {
    arriba: 'M8 13V3M4 7l4-4 4 4', abajo: 'M8 3v10M4 9l4 4 4-4', duplicar: 'M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3',
    guardar: 'M4 2.5h8v11L8 10.5l-4 3z', borrar: 'M4 4l8 8M12 4l-8 8',
  }[tipo]
  return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
}
export function BotonIcono(p: { tipo: 'arriba' | 'abajo' | 'duplicar' | 'guardar' | 'borrar'; etiqueta: string; alPulsar: () => void; inactivo?: boolean }) {
  return <button className={`ico ${p.tipo}`} aria-label={p.etiqueta} title={p.etiqueta} onClick={p.alPulsar} disabled={p.inactivo}><Icono tipo={p.tipo} /></button>
}

export function Dialogo({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-label={titulo} onCancel={(e) => { e.preventDefault(); cerrar() }}><h2>{titulo}</h2>{children}</dialog>
}

export interface Pregunta { titulo: string; texto: string; aceptar: string; alAceptar: () => void }
export function Confirmar({ p, cerrar }: { p: Pregunta; cerrar: () => void }) {
  return <Dialogo titulo={p.titulo} cerrar={cerrar}><p>{p.texto}</p>
    <div className="fila fin"><button className="btn" autoFocus onClick={cerrar}>Cancelar</button>
      <button className="btn peligro" onClick={() => { cerrar(); p.alAceptar() }}>{p.aceptar}</button></div></Dialogo>
}

/** La hoja A4 reducida al ancho disponible. */
export function VistaPrevia({ html }: { html: string }) {
  const caja = useRef<HTMLDivElement>(null), marco = useRef<HTMLIFrameElement>(null)
  const [escala, setEscala] = useState(0.45)
  const [alto, setAlto] = useState(1123)
  const medir = () => {
    const d = marco.current?.contentDocument
    if (d?.body) setAlto(Math.max(1123, d.body.scrollHeight))
  }
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setEscala(e.contentRect.width / 794))
    o.observe(caja.current!)
    return () => o.disconnect()
  }, [])
  const conMargen = html.replace('</style>', 'body{padding:14mm 15mm}</style>')
  return <div ref={caja} className="hoja" style={{ height: alto * escala }}>
    <iframe ref={marco} title="Vista previa del PDF" tabIndex={-1} sandbox="allow-same-origin" srcDoc={conMargen} onLoad={medir}
      style={{ width: 794, height: alto, transform: `scale(${escala})` }} />
  </div>
}
