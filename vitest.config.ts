import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    // Gives every test an in-memory IndexedDB (data-layer tests).
    setupFiles: ['fake-indexeddb/auto'],
    include: ['lib/**/*.test.ts', 'components/**/*.test.tsx'],
    exclude: ['e2e/**', 'node_modules/**'],
  },
});
