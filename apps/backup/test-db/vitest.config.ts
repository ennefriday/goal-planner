import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    root: fileURLToPath(new URL('..', import.meta.url).href),
    include: ['test-db/*.db.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
})
