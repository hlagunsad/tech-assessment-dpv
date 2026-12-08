import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // '@/x' means 'src/x', so imports never climb with ../../
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // One .env at the repo root serves the client and the server.
  envDir: '..',
  server: {
    // In development, /api goes to the Express server, so there is no CORS setup.
    proxy: { '/api': 'http://localhost:3000' },
  },
})
