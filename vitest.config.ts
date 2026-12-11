import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals:     true,
    setupFiles:  ['./src/test/setup.ts'],
    // tests/e2e/** are Playwright specs (separate runner, npm run test:e2e).
    // node_modules is excluded by default; we re-add it so the explicit
    // list stays self-documenting.
    exclude:     ['node_modules/**', 'tests/e2e/**', 'backend/**'],
    coverage: {
      provider:   'v8',
      reporter:   ['text', 'html'],
      include:    ['src/**/*.ts', 'src/**/*.tsx'],
      exclude:    ['src/test/**', 'src/main.tsx', 'src/i18n/**'],
    },
  },
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
})
