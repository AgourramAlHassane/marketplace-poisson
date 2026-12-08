import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  server: {
  host: "0.0.0.0",
  watch: {
    usePolling: true,
    interval: 1000
  },
   proxy: {
    "/api": {
      target: "http://backend:8000",
      changeOrigin: true
    }
  }
}
})
