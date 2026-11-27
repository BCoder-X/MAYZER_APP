import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  root: fileURLToPath(new URL('..', import.meta.url)),
  plugins: [react()],
  css: { modules: { classNameStrategy: 'non-scoped' } },
  test: { environment: 'jsdom', globals: false, setupFiles: ['./tests/vitest.setup.js'], include: ['tests/**/*.test.jsx'] },
});
