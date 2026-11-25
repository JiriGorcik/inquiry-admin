import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Calls to /api go to the Nest server, so the browser sees one origin and needs no CORS.
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: {
    // Components render into a simulated browser page.
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
