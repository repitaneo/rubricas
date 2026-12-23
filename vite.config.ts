import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => ({
  plugins: [react(), {
    // El servidor de desarrollo necesita scripts en línea; la app final no los permite.
    name: 'csp-desarrollo',
    transformIndexHtml: (h: string) => (command === 'serve' ? h.replace("default-src 'self'", "default-src 'self'; script-src 'self' 'unsafe-inline'") : h),
  }],
  base: './',
}))
