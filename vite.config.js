import {defineConfig} from 'vite';

export default defineConfig({
  // Las rutas relativas permiten servir la misma compilación desde un subdirectorio.
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks: {'effects': ['./src/effects.js']},
      },
    },
  },
});
