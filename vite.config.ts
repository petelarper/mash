/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Served from https://<user>.github.io/mash/. CI overrides via VITE_BASE to match the
  // repository name exactly, since GitHub Pages paths are case-sensitive.
  base: process.env.VITE_BASE ?? '/mash/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
