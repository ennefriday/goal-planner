import { defineConfig } from 'astro/config'
import { files } from './src/build/files'
import { tokens } from './src/build/tokens'
import { CONFIG } from './src/config'

export default defineConfig({
  site: CONFIG.site ?? undefined,
  outDir: process.env.LANDING_OUT ?? './dist',
  // "/privacy" is the file privacy.html, which Cloudflare shows without the ending.
  build: { format: 'file', assets: 'assets', inlineStylesheets: 'always' },
  trailingSlash: 'never',
  devToolbar: { enabled: false },
  integrations: [files(CONFIG)],
  vite: { plugins: [tokens()], build: { assetsInlineLimit: 0 } },
})
