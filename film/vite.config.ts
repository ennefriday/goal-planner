import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// The voice and the photographs of the app are not in the repo. ASSETS names the folder that has them.
export default defineConfig({
  root: import.meta.dirname,
  publicDir: process.env.ASSETS ?? 'assets',
  server: { fs: { allow: [resolve(import.meta.dirname, '..')] }, hmr: false },
  optimizeDeps: { include: ['gsap', 'gsap/CustomEase'] },
})
