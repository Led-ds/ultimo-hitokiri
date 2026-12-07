import { defineConfig } from 'vite';

export default defineConfig({
  // Caminho relativo garante funcionamento em subdiretórios do GitHub Pages
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
  },
});
