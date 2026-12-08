import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

function resolveShortCommitHash(): string {
  if (process.env.GITHUB_SHA) {
    return process.env.GITHUB_SHA.slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

const commitHash = resolveShortCommitHash();

export default defineConfig({
  // Caminho base correspondente ao repositório no GitHub Pages
  base: '/ultimo-hitokiri/',
  define: {
    __APP_COMMIT_HASH__: JSON.stringify(commitHash),
  },
  plugins: [
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'O Último Hitokiri',
        short_name: 'Hitokiri',
        description: 'Jogo de combate de espada em estilo sumi-e na Kyoto de 1864.',
        lang: 'pt-BR',
        start_url: '/ultimo-hitokiri/',
        scope: '/ultimo-hitokiri/',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        theme_color: '#171717',
        background_color: '#E8E4D9',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-192-maskable.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cacheId: `ultimo-hitokiri-${commitHash}`,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        navigateFallback: '/ultimo-hitokiri/index.html',
        runtimeCaching: [
          {
            // index.html / navegação com estratégia rede primeiro para pegar atualizações
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: `uh-pages-${commitHash}`,
              networkTimeoutSeconds: 4,
            },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: true,
  },
});
