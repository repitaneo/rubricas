import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { comprobarActualizaciones } from './actualizaciones.mjs'
import { crearAlmacen } from './almacen.mjs'
import { hacerRellenable } from './rellenable.mjs'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const almacen = crearAlmacen(path.join(app.getPath('userData'), 'datos'))
const LIMITE = 5 * 1024 * 1024
let ventana = null
let lista = false
const pendientes = []

// ---------- Abrir archivos .rubrica con doble clic ----------
function leerRubrica(ruta) {
  if (fs.statSync(ruta).size > LIMITE) throw new Error('El archivo es demasiado grande para ser una rúbrica.')
  return { nombre: path.basename(ruta), texto: fs.readFileSync(ruta, 'utf8') }
}
function abrirRuta(ruta) {
  if (!ventana || !lista) {
    pendientes.push(ruta)
    if (app.isReady() && !ventana) crearVentana()
    return
  }
  try { ventana.webContents.send('archivo-abierto', leerRubrica(ruta)) } catch (e) { dialog.showErrorBox('No se ha podido abrir', e.message) }
  if (ventana.isMinimized()) ventana.restore()
  ventana.focus()
}
const deArgumentos = (args) => args.find((a) => a.toLowerCase().endsWith('.rubrica'))

app.on('open-file', (e, ruta) => { e.preventDefault(); abrirRuta(ruta) }) // Mac
if (!app.requestSingleInstanceLock()) app.quit()
app.on('second-instance', (_e, args) => { // Windows
  const ruta = deArgumentos(args)
  if (ruta) abrirRuta(ruta)
  else if (ventana) ventana.focus()
})

// ---------- Ventana ----------
function crearVentana() {
  lista = false
  ventana = new BrowserWindow({
    width: 1360, height: 900, minWidth: 980, minHeight: 640, title: 'Rúbricas', backgroundColor: '#f1f3f6',
    webPreferences: { preload: path.join(aqui, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  })
  ventana.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  ventana.webContents.on('will-navigate', (e) => e.preventDefault())
  ventana.on('closed', () => { ventana = null; lista = false })
  ventana.loadFile(path.join(aqui, '..', 'dist', 'index.html'))
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'Archivo', submenu: [{ role: 'close', label: 'Cerrar ventana' }] },
    { label: 'Edición', submenu: [
      { role: 'undo', label: 'Deshacer' }, { role: 'redo', label: 'Rehacer' }, { type: 'separator' },
      { role: 'cut', label: 'Cortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Pegar' }, { role: 'selectAll', label: 'Seleccionar todo' },
    ] },
    { label: 'Visualización', submenu: [
      { role: 'zoomIn', label: 'Ampliar' }, { role: 'zoomOut', label: 'Reducir' }, { role: 'resetZoom', label: 'Tamaño real' },
      { type: 'separator' }, { role: 'togglefullscreen', label: 'Pantalla completa' }, { role: 'toggleDevTools', label: 'Herramientas de desarrollo' },
    ] },
  ]))
  const ruta = deArgumentos(process.argv.slice(1))
  if (ruta) pendientes.push(ruta)
  crearVentana()
  app.on('activate', () => { if (!ventana) crearVentana() })
  comprobarActualizaciones(() => ventana)
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })

// ---------- Operaciones que pide la pantalla ----------
const op = (nombre, fn) => ipcMain.handle(nombre, (_e, ...args) => fn(...args))
const papelera = async (rutas) => { for (const r of rutas) await shell.trashItem(r) }
const limpio = (n) => String(n).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'Rúbrica'
const guardarComo = async (nombre, extension, tipo) => {
  const r = await dialog.showSaveDialog(ventana, {
    defaultPath: path.join(app.getPath('documents'), `${limpio(nombre)}.${extension}`), filters: [{ name: tipo, extensions: [extension] }],
  })
  return r.canceled ? null : r.filePath
}

op('lista', () => {
  lista = true
  for (const r of pendientes.splice(0)) abrirRuta(r)
})
op('rubricas', () => almacen.rubricas())
op('guardarRubrica', (r) => almacen.guardarRubrica(r))
op('eliminarRubrica', (id) => papelera(almacen.rutasRubrica(id)))
op('correcciones', (rid) => almacen.correcciones(rid))
op('guardarCorreccion', (c) => almacen.guardarCorreccion(c))
op('eliminarCorreccion', (rid, id) => papelera(almacen.rutasCorreccion(rid, id)))
op('apartados', () => almacen.apartados())
op('guardarApartado', (a) => almacen.guardarApartado(a))
op('eliminarApartado', (id) => papelera(almacen.rutasApartado(id)))

op('exportarArchivo', async (nombre, texto) => {
  const ruta = await guardarComo(nombre, 'rubrica', 'Rúbrica')
  if (ruta) fs.writeFileSync(ruta, texto)
  return ruta && path.basename(ruta)
})
op('abrirArchivo', async () => {
  const r = await dialog.showOpenDialog(ventana, { properties: ['openFile'], filters: [{ name: 'Rúbrica', extensions: ['rubrica', 'json'] }] })
  return r.canceled ? null : leerRubrica(r.filePaths[0])
})
// Con `plan`, el PDF sale rellenable en Adobe (ver src/formulario.ts).
op('exportarPdf', async (nombre, html, pie, plan) => {
  const ruta = await guardarComo(nombre, 'pdf', 'PDF')
  if (!ruta) return null
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rubricas-'))
  const oculta = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
  try {
    const f = path.join(dir, 'hoja.html')
    fs.writeFileSync(f, html)
    await oculta.loadFile(f)
    const pdf = await oculta.webContents.printToPDF({
      pageSize: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;padding:0 15mm;font:8pt Arial,sans-serif;color:#444;display:flex;justify-content:space-between"><span>${pie}</span><span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span></div>`,
      margins: { top: 0.55, bottom: 0.7, left: 0.59, right: 0.59 }, // pulgadas
    })
    fs.writeFileSync(ruta, plan ? await hacerRellenable(pdf, plan) : pdf)
  } finally {
    oculta.destroy()
    fs.rmSync(dir, { recursive: true, force: true })
  }
  shell.openPath(ruta)
  return path.basename(ruta)
})
