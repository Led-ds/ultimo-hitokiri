import { defineConfig } from 'vite';

export default defineConfig({
  // Caminho base correspondente ao repositório no GitHub Pages
  base: '/ultimo-hitokiri/',
  build: {
    target: 'es2022',
    sourcemap: true,
  },
});
