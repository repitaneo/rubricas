// Comprueba al arrancar si hay una versión nueva en las Releases de GitHub.
//
// Windows: electron-updater la descarga en segundo plano y la instala al cerrar la app.
// Mac: Apple solo deja que una app se reemplace sola si está firmada con una cuenta de
// desarrollador, y esta no lo está. Así que se avisa y se descarga el .dmg en el navegador.
//
// Sin conexión, o si GitHub no responde, no se avisa de nada: se vuelve a mirar en el próximo arranque.

import { app, dialog, shell } from 'electron'
import { dmgPara, esMasNueva, REPOSITORIO } from './versiones.mjs'

const registrar = (e) => console.warn('Actualizaciones:', e?.message ?? e)
/** Aviso sobre la ventana, si hay una abierta. */
const preguntar = (ventana, opciones) => { const v = ventana(); return v ? dialog.showMessageBox(v, opciones) : dialog.showMessageBox(opciones) }

async function enWindows(ventana) {
  const { autoUpdater } = (await import('electron-updater')).default
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.on('error', registrar)
  autoUpdater.on('update-downloaded', async ({ version }) => {
    const { response } = await preguntar(ventana, {
      type: 'info', buttons: ['Reiniciar ahora', 'Más tarde'], defaultId: 0, cancelId: 1,
      message: `Rúbricas ${version} está lista`,
      detail: 'Se instalará al cerrar la app. Si reinicias ahora, tus rúbricas y correcciones se conservan.',
    })
    if (response === 0) autoUpdater.quitAndInstall()
  })
  await autoUpdater.checkForUpdates()
}

async function enMac(ventana) {
  const url = `https://api.github.com/repos/${REPOSITORIO.owner}/${REPOSITORIO.repo}/releases/latest`
  const r = await fetch(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Rubricas' } })
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}`)
  const release = await r.json()
  if (!esMasNueva(release.tag_name, app.getVersion())) return
  const dmg = dmgPara(release, process.arch)
  const { response } = await preguntar(ventana, {
    type: 'info', buttons: ['Descargar', 'Más tarde'], defaultId: 0, cancelId: 1,
    message: `Hay una versión nueva: ${release.tag_name.replace(/^v/, '')}`,
    detail: `Tienes la ${app.getVersion()}. Al descargarla, ábrela y arrastra Rúbricas a Aplicaciones para reemplazar la actual. Tus rúbricas y correcciones se conservan.`,
  })
  if (response === 0) shell.openExternal(dmg?.browser_download_url ?? release.html_url)
}

/** `ventana` devuelve la ventana actual, para que los avisos salgan sobre ella. */
export function comprobarActualizaciones(ventana) {
  if (!app.isPackaged) return // en desarrollo no hay nada que actualizar
  const comprobar = process.platform === 'win32' ? enWindows : process.platform === 'darwin' ? enMac : null
  comprobar?.(ventana).catch(registrar)
}
