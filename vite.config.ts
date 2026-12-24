import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In development the API runs separately (`npm run dev:api`) and Vite proxies to it.
export default defineConfig({
  plugins: [react()],
  build: { target: ['es2020', 'safari15'] },
  server: { proxy: { '/api': 'http://localhost:8787' } },
})
