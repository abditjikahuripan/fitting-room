import { defineConfig } from 'vite'

export default defineConfig({
  // Relative base so the built site also works from any static host / subpath.
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false
  },
  server: {
    port: 5173
  }
})
