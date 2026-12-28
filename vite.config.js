import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative paths, so the build works on any host or subfolder
  server: { open: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 }, // three.js is the bulk of the bundle
});
