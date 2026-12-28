import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  preview: {
    host: '127.0.0.1',
    port: 4173,
    allowedHosts: true,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'bundle',
    sourcemap: false,
  },
});
