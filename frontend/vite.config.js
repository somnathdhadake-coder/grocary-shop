import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,        // reachable via localhost and 127.0.0.1
    port: 5173,
    strictPort: false,
    proxy: {
      // Optional: use VITE_API_BASE_URL=/api to avoid CORS entirely in dev
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
})
