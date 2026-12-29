import { defineConfig } from '@playwright/test';
import { APP_PORT, APP_URL } from './env';

// Percursos completos da app no browser, contra uma API e uma base de dados só de testes (ver setup.ts).
export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  outputDir: `./.tmp/results-${APP_PORT}`,
  globalSetup: './setup.ts',
  // Os ficheiros correm em paralelo; dentro de cada um, por ordem.
  workers: 4,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list'], ['html', { outputFolder: `./.tmp/report-${APP_PORT}`, open: 'never' }]],
  use: {
    baseURL: APP_URL,
    channel: 'chrome',
    viewport: { width: 393, height: 852 },
    hasTouch: true,
    locale: 'pt-PT',
    timezoneId: 'Europe/Lisbon',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
