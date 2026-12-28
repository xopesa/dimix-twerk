import { defineConfig } from 'vite';

// base './' — относительные пути: одинаково работает на GitHub Pages, в Tauri и в Capacitor
export default defineConfig({
  base: './',
  server: { port: 5173 },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: { manualChunks: (id) => (id.includes('node_modules/phaser') ? 'phaser' : undefined) },
    },
  },
});
