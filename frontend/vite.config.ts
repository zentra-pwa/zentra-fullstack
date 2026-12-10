import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { versionPlugin } from './version-plugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), versionPlugin(process.env.RENDER_GIT_COMMIT)],
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
