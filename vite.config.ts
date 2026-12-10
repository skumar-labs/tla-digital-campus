/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Tests must not depend on the host time zone (the development machine is in
// Toronto). Forcing UTC means any accidental use of local time fails loudly.
process.env.TZ = 'UTC';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['./tests/setup.ts'],
    env: { TZ: 'UTC' },
    restoreMocks: true,
    // Full-route UI tests drive many user-event steps in jsdom; under parallel
    // load they can exceed Vitest's 5 s default without any real failure.
    testTimeout: 30_000,
  },
});
