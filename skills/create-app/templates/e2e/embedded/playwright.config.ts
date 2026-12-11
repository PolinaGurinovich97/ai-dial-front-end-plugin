import { defineConfig, devices } from '@playwright/test';

import { APP_NAME, HOST_ORIGIN, HOST_PORT } from './e2e/support/host-servers';
import { APP_ORIGIN, APP_PORT } from './e2e/support/servers';

const isCI = Boolean(process.env.CI);

/*
 * End-to-end tests run the production build of the app inside a fake DIAL
 * Chat host (e2e/host/). The app is built with the host's origin and the test
 * protocol name; variables already in the environment take precedence over
 * .env files, so a local .env.local does not leak in.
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
    baseURL: HOST_ORIGIN,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `npx vite build --outDir dist-e2e/app --emptyOutDir && npx vite preview --outDir dist-e2e/app --port ${APP_PORT}`,
      url: APP_ORIGIN,
      env: { VITE_DIAL_HOST_ORIGIN: HOST_ORIGIN, VITE_DIAL_APP_NAME: APP_NAME },
      reuseExistingServer: !isCI,
      timeout: 180_000,
    },
    {
      command: `npx vite build --config e2e/host/vite.config.ts && npx vite preview --config e2e/host/vite.config.ts --port ${HOST_PORT}`,
      url: HOST_ORIGIN,
      reuseExistingServer: !isCI,
      timeout: 120_000,
    },
  ],
});
