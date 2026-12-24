import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import app from './package.json' with { type: 'json' }

export default defineConfig({
  // The router plugin has to come before the React plugin.
  define: { __APP_VERSION__: JSON.stringify(app.version) },
  // The licences of everything that is bundled, for Settings, About.
  build: { license: { fileName: 'licenses.md' } },
  plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss()],
  // Rust build files are large and locked while compiling, which breaks the watcher on Windows.
  server: { watch: { ignored: ['**/src-tauri/**'] } },
})
