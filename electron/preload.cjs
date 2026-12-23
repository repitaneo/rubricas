const { contextBridge, ipcRenderer } = require('electron')

const operaciones = [
  'lista', 'rubricas', 'guardarRubrica', 'eliminarRubrica', 'correcciones', 'guardarCorreccion', 'eliminarCorreccion',
  'apartados', 'guardarApartado', 'eliminarApartado', 'exportarArchivo', 'abrirArchivo', 'exportarPdf',
]
const api = Object.fromEntries(operaciones.map((o) => [o, (...args) => ipcRenderer.invoke(o, ...args)]))
api.alAbrirArchivo = (fn) => { ipcRenderer.on('archivo-abierto', (_e, archivo) => fn(archivo)) }
contextBridge.exposeInMainWorld('api', api)
