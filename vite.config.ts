import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative Pfade: der Build läuft so auf jedem statischen Host, auch in einem Unterordner
  // (z. B. GitHub Pages unter /<repo>/). Navigation läuft über den Hash, kein Server-Routing nötig.
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  // MapLibre 6 lädt seinen Web-Worker relativ zu import.meta.url → nicht vorbündeln
  optimizeDeps: { exclude: ['maplibre-gl'] },
  // Web-Worker (MapLibre) als ES-Modul bündeln
  worker: { format: 'es' },
  build: {
    // Große Bibliotheken in eigene Dateien: bessere Zwischenspeicherung im Browser
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'maplibre', test: /node_modules[\\/]maplibre-gl/ },
            { name: 'three', test: /node_modules[\\/]three/ },
            { name: 'vendor', test: /node_modules/ },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 1200,
  },
})
