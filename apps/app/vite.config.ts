import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import app from './package.json' with { type: 'json' }
import { webVersion } from './web/plugin.ts'

export default defineConfig(({ mode }) => ({
  // The router plugin has to come before the React plugin.
  define: { __APP_VERSION__: JSON.stringify(app.version) },
  // The licences of everything that is bundled, for Settings, About.
  build: { license: { fileName: 'licenses.md' } },
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    // `pnpm web`, for browsers. Android and Windows bring their files along and get none of it.
    mode === 'web' && webVersion(),
  ],
  // Rust build files are large and locked while compiling, which breaks the watcher on Windows.
  server: { watch: { ignored: ['**/src-tauri/**'] } },
}))
