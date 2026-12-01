import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The app imports pipeline/data/*.json (one level up) at build time.
    fs: { allow: ['..'] },
  },
})
