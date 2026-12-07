import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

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

export default defineConfig({
  // Caminho base correspondente ao repositório no GitHub Pages
  base: '/ultimo-hitokiri/',
  define: {
    __APP_COMMIT_HASH__: JSON.stringify(resolveShortCommitHash()),
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
});
