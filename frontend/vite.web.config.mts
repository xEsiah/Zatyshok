import { resolve } from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Mode dev web pur (sans Electron) : renderer seul dans le navigateur,
 * HMR instantané, pas de redémarrage du process main.
 *   npm run dev:web   (ou `make dev-web`)
 */
export default defineConfig({
  root: resolve(import.meta.dirname, 'src/renderer'),
  envDir: resolve(import.meta.dirname, '..'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@renderer': resolve(import.meta.dirname, 'src/renderer/src')
    }
  },
  server: {
    port: 5173
  },
  build: {
    outDir: resolve(import.meta.dirname, 'out/renderer')
  }
})
