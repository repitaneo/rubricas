// La hoja A4. El mismo HTML sirve para la vista previa y para el PDF.
import { CAMPO, enlaceCampo } from './campos.ts'
import { nota, notaApartado, numero, tipoDe, totalRubrica, type Apartado, type Correccion, type RubricaArchivo } from './modelo.ts'

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const CSS = `
*{box-sizing:border-box}
body{margin:0;font:10.5pt/1.35 -apple-system,"Segoe UI",Inter,Arial,sans-serif;color:#111;background:#fff}
a{color:inherit;text-decoration:none}
table{width:100%;border-collapse:collapse}
td{padding:0}
.cab{display:flex;gap:6mm;align-items:flex-start}
h1{flex:1;font-size:17pt;line-height:1.2;margin:0 0 3mm}
.boton{flex:none;width:26mm;height:7mm}
.id{display:flex;gap:8mm;align-items:center;padding-bottom:5mm}
.id>div{display:flex;gap:2.5mm;align-items:center}
.cas{display:flex}
.cas i{width:6mm;height:7.5mm;border:.3mm solid #111;margin-left:-.3mm;font:600 12pt/7mm ui-monospace,Menlo,Consolas,monospace;text-align:center}
.lin{flex:1;border-bottom:.3mm solid #111;min-height:6mm;display:flex;align-items:flex-end}
tr{break-inside:avoid}
.ap td{padding-top:4mm}
.ap{break-after:avoid}
.ap div,.tot div{display:flex;justify-content:space-between;align-items:flex-end;gap:6mm;font-weight:700;font-size:12pt;border-bottom:.4mm solid #111;padding-bottom:1mm}
.ap span:last-child,.tot span:last-child{white-space:nowrap}
.hueco{display:inline-block;width:14mm;height:5.5mm;border-bottom:.3mm solid #111;vertical-align:bottom}
.el{display:flex;gap:4mm;padding-top:2.4mm}
.nom{width:36mm;flex:none;overflow-wrap:anywhere}
.der{flex:1;min-width:0}
.ops{display:flex;flex-wrap:wrap;gap:1.2mm 6mm}
.ops.niv{flex-wrap:nowrap;gap:3mm}
.op{display:flex;gap:1.6mm;overflow-wrap:anywhere;min-width:0}
.niv .op{flex:1 1 0}
.op small{display:block;font-size:9pt;line-height:1.3;color:#333}
.op svg,.op a{flex:none;display:block;width:3.6mm;height:3.6mm;margin-top:.7mm}
.op a svg{margin:0}
.si{font-weight:700}.si small{font-weight:400}
.obs{display:flex;gap:2mm;align-items:flex-end;padding-top:1.4mm;font-size:9.5pt;color:#333}
.obs .linea{flex:1;border-bottom:.2mm solid #888;min-height:6mm;overflow-wrap:anywhere}
.obs.con{align-items:flex-start}.obs.con .linea{border:0;min-height:0;white-space:pre-wrap}
.tot td{padding-top:6mm}.tot div{border:0;border-top:.6mm solid #111;padding-top:2mm;font-size:14pt}
`
const caja = (si: boolean) =>
  `<svg viewBox="0 0 12 12" fill="none" stroke="#111"><path d="M.6.6h10.8v10.8H.6z"/>${si ? '<path stroke-width="1.8" d="M2.6 2.6l6.8 6.8M9.4 2.6L2.6 9.4"/>' : ''}</svg>`

/** Con `campos`, la hoja sale sin valores y marca dónde va cada campo del PDF rellenable. */
export interface OpcionesHoja { campos?: boolean }

/** Un sitio que se rellena. En la hoja con campos lleva la marca del suyo; si no, es un elemento normal. */
const sitio = (campos: boolean, clase: string, nombre: string, dentro = '', opcion?: string) =>
  campos ? `<a class="${clase}" href="${enlaceCampo(nombre, opcion)}">${dentro}</a>` : `<span class="${clase}">${dentro}</span>`

function apartado(a: Apartado, i: number, c: Correccion | undefined, campos: boolean): string {
  const filas = a.elementos.map((e, j) => {
    const obs = c?.observaciones[e.id]?.trim()
    const ops = e.opciones.map((o, k) => {
      const si = c?.marcas[e.id] === o.id
      const marca = campos ? sitio(true, 'marca', CAMPO.elemento(i, j), caja(false), CAMPO.opcion(k)) : caja(si)
      return `<div class="op${si ? ' si' : ''}">${marca}<span>${esc(o.texto)} <b>${numero(o.puntos)}</b>${o.descripcion ? `<small>${esc(o.descripcion)}</small>` : ''}</span></div>`
    }).join('')
    const o = !c ? `<div class="obs"><span>Obs.</span>${sitio(campos, 'linea', CAMPO.observaciones(i, j))}</div>`
      : obs ? `<div class="obs con"><span>Obs.</span><span class="linea">${esc(obs)}</span></div>` : ''
    const enColumnas = tipoDe(e).enColumnas(e)
    return `<tr><td><div class="el"><div class="nom">${esc(e.nombre)}</div><div class="der"><div class="ops${enColumnas ? ' niv' : ''}">${ops}</div>${o}</div></div></td></tr>`
  }).join('')
  const puntos = c ? numero(notaApartado(c, a)) : sitio(campos, 'hueco', CAMPO.nota(i))
  return `<tr class="ap"><td><div><span>${esc(a.nombre)}</span><span>${puntos} / ${numero(a.maximo)}</span></div></td></tr>${filas}`
}

/**
 * Con corrección, la hoja sale rellenada; sin ella, en blanco para escribir a mano.
 * Con `campos` sale siempre en blanco: los valores de la corrección van en los campos del PDF.
 */
export function hoja(r: RubricaArchivo, correccion?: Correccion, { campos = false }: OpcionesHoja = {}): string {
  const c = campos ? undefined : correccion
  const casillas = Array.from({ length: 9 }, (_, i) => `<i>${esc(c?.codigo[i] ?? '')}</i>`).join('')
  const boton = campos ? sitio(true, 'boton', CAMPO.guardar) : ''
  const total = c ? numero(nota(c)) : sitio(campos, 'hueco', CAMPO.total)
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(r.nombre)}</title><style>${CSS}</style></head><body>
<table><thead><tr><td><div class="cab"><h1>${esc(r.nombre)}</h1>${boton}</div><div class="id"><div><span>DNI o plica</span>${sitio(campos, 'cas', CAMPO.codigo, casillas)}</div><div style="flex:1"><span>Corrector/a</span>${sitio(campos, 'lin', CAMPO.corrector, esc(c?.corrector ?? ''))}</div></div></td></tr></thead>
<tbody>${r.apartados.map((a, i) => apartado(a, i, c, campos)).join('')}
<tr class="tot"><td><div><span>Total</span><span>${total} / ${numero(totalRubrica(r))}</span></div></td></tr></tbody></table></body></html>`
}

export const pie = (r: RubricaArchivo) =>
  `Versión ${r.version} · ${new Date().toLocaleDateString('es-ES')}`
