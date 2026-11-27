import { defineConfig } from 'vitest/config';
import { ink } from './vite-plugin-ink';

export default defineConfig({
  base: './',
  plugins: [ink()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
