import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import app from './package.json' with { type: 'json' }
import { ANDROID_POLICY } from './policy.ts'
import { webVersion } from './web/plugin.ts'

/**
 * First in the page, so it counts for everything after it. An old WebView gets Capacitor's own script as a tag, and
 * Capacitor puts that right behind `<head>`, so before the policy. A newer one runs it outside the page (JSInjector and
 * Bridge in Capacitor 9). Windows and the web get their policy with the answer instead.
 */
const androidPolicy = (): Plugin => ({
  name: 'goalwren-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: ANDROID_POLICY },
      injectTo: 'head-prepend',
    },
  ],
})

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
    // Tauri says so when it is the one that builds.
    mode !== 'web' && !process.env.TAURI_ENV_PLATFORM && androidPolicy(),
  ],
  // Rust build files are large and locked while compiling, which breaks the watcher on Windows.
  server: { watch: { ignored: ['**/src-tauri/**'] } },
}))
