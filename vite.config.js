import { defineConfig } from 'vite';

// base: './' — относительные пути, чтобы сборка работала на GitHub Pages под любым именем репозитория
export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 800 },
});
