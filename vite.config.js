import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 800 },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
});
