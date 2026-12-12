import type { Plugin } from 'vite'

// Emite /version.json con el commit desplegado para que el job verify de
// deploy.yml pueda comprobar qué versión sirve el frontend.
export function versionPlugin(commit: string | undefined): Plugin {
  return {
    name: 'zentra-version',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ commit: commit || null }),
      })
    },
  }
}
