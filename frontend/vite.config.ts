import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { versionPlugin } from './version-plugin.ts'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), versionPlugin(process.env.RENDER_GIT_COMMIT), tailwindcss()],
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },

  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  
})
