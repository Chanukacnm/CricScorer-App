import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': import.meta.dirname } },
  test: {
    environment: 'jsdom',
    // Gives every test an in-memory IndexedDB (data-layer tests).
    setupFiles: ['fake-indexeddb/auto'],
    include: ['{app,components,lib}/**/*.test.{ts,tsx}'],
    exclude: ['e2e/**', 'node_modules/**'],
  },
});
