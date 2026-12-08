import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 45000,
  use: {
    baseURL: 'http://127.0.0.1:4173/ultimo-hitokiri/',
  },
  projects: [
    {
      name: 'iphone-13-landscape',
      use: {
        ...devices['iPhone 13 landscape'],
        browserName: 'webkit',
      },
    },
    {
      name: 'iphone-13-portrait',
      use: {
        ...devices['iPhone 13'],
        browserName: 'webkit',
      },
    },
  ],
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/ultimo-hitokiri/',
    reuseExistingServer: true,
    timeout: 15000,
  },
});
