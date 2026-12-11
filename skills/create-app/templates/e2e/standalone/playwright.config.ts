import { defineConfig, devices } from '@playwright/test';

import { APP_ORIGIN, APP_PORT } from './e2e/support/servers';

const isCI = Boolean(process.env.CI);

/*
 * End-to-end tests run the production build of the app, served by
 * `vite preview` on a port of its own. Requests to the BFF that a test does
 * not answer itself go through the preview proxy, like the dev server's.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: APP_ORIGIN,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx vite build --outDir dist-e2e/app --emptyOutDir && npx vite preview --outDir dist-e2e/app --port ${APP_PORT}`,
    url: APP_ORIGIN,
    reuseExistingServer: !isCI,
    timeout: 180_000,
  },
});
