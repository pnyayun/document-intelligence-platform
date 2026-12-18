import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // Inside docker-compose the backend is reachable as http://backend:5000.
      '/api': process.env.API_PROXY_TARGET || 'http://localhost:5000',
    },
  },
})
