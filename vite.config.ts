import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// In development the Vite dev server proxies /api to the local server (npm run dev:server).
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:4173' } },
  test: { include: ['server/**/*.test.ts', 'src/**/*.test.ts', 'shared/**/*.test.ts'] },
})
