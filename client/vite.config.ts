import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * In development and preview the API runs separately (server/, port 4000).
 * Proxying it under the same origin keeps the session cookie first-party.
 */
const apiProxy = {
  '/api': { target: 'http://localhost:4000' },
  '/uploads': { target: 'http://localhost:4000' },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
