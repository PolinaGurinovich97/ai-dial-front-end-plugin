/*
 * Playwright fixtures every end-to-end test uses, standalone or embedded:
 * a mocked DIAL Chat BFF session, a guard against console errors, the
 * English text of i18n keys, and which optional parts the app has.
 */
import { existsSync, readFileSync } from 'node:fs';

import { test as base, expect } from '@playwright/test';

import { APP_ORIGIN } from './servers';

const projectFile = (path: string): URL =>
  new URL(`../../${path}`, import.meta.url);

/** Which optional parts create-app added; tests for a missing part are skipped. */
export const features = {
  /** DIAL light and dark themes (src/theme). */
  themes: existsSync(projectFile('src/theme/DialThemeProvider.tsx')),
  /** Embedded viewer or visualizer: follows the theme id in the host's data. */
  hostThemeSync: existsSync(projectFile('src/host/HostThemeSync.tsx')),
  /** Sign-in with the session of DIAL Chat's BFF (src/auth). */
  bffSignIn: existsSync(projectFile('src/auth/RequireAuth.tsx')),
};

const messages: unknown = JSON.parse(
  readFileSync(projectFile('src/i18n/en.json'), 'utf8'),
);

/** The English text of an i18n key, such as `t(I18nKey.AppName)`. */
export const t = (key: string): string => {
  const value = key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        typeof node === 'object' && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      messages,
    );
  if (typeof value !== 'string') {
    throw new Error(`No English text for i18n key "${key}".`);
  }
  return value;
};

/** The DIAL Chat BFF session the mocked `/api/v1/auth/*` endpoints report. */
export enum Session {
  SignedIn = 'signedIn',
  SignedOut = 'signedOut',
}

/**
 * Identity providers by id, with their labels. A map, not an array: Playwright
 * reads an array given to `test.use()` as a `[value, options]` pair.
 */
export type TestProviders = Record<string, string>;

export const TEST_USER = {
  sub: 'e2e-user',
  providerId: 'keycloak',
  claims: { name: 'E2E User', email: 'e2e.user@example.com' },
};

export const TEST_PROVIDERS: TestProviders = { keycloak: 'Keycloak' };

export const AUTH_ENDPOINT = {
  Me: `${APP_ORIGIN}/api/v1/auth/me`,
  Providers: `${APP_ORIGIN}/api/v1/auth/providers`,
  /** `/login/<provider id>?callbackUrl=…`, where the BFF starts the provider's sign-in. */
  Login: `${APP_ORIGIN}/api/v1/auth/login/`,
};

const UNAUTHORIZED_RESPONSE = /the server responded with a status of 401/;

/** Console errors a BFF failure test expects; pass them to `consoleErrors.ignore`. */
export const BFF_FAILURE_ERRORS = {
  /** The browser's log line for a 5xx response. */
  failedResponse: /the server responded with a status of 5\d\d/,
  /** A request the test aborted, in Chromium and WebKit wording. */
  networkFailure: /net::ERR_FAILED|Failed to fetch|Load failed/,
  /** UserProvider, when the session check fails. */
  sessionNotLoaded: /The session could not be loaded/,
  /** RequireAuth, when the provider list fails. */
  providersNotLoaded: /The sign-in options could not be loaded/,
};

/** Console errors and uncaught exceptions of the page and every frame in it. */
export interface ConsoleErrors {
  /** Stops a known, expected error from failing the test. */
  ignore: (pattern: RegExp) => void;
}

export interface BaseFixtures {
  /** The session `/api/v1/auth/me` reports. Switch with `test.use({ session })`. */
  session: Session;
  /** What `/api/v1/auth/providers` lists. Switch with `test.use({ providers })`. */
  providers: TestProviders;
  consoleErrors: ConsoleErrors;
}

export const test = base.extend<BaseFixtures>({
  session: [Session.SignedIn, { option: true }],
  providers: [TEST_PROVIDERS, { option: true }],

  /* Answers the BFF session endpoints, so apps with DIAL Chat sign-in run without chat-api. Unused otherwise. */
  page: async ({ page, session, providers }, use) => {
    await page.route(AUTH_ENDPOINT.Me, (route) =>
      session === Session.SignedIn
        ? route.fulfill({
            json: TEST_USER,
            headers: { 'X-CSRF-Token': 'e2e-csrf-token' },
          })
        : route.fulfill({ status: 401, json: { message: 'Unauthorized' } }),
    );
    await page.route(AUTH_ENDPOINT.Providers, (route) =>
      route.fulfill({
        json: Object.entries(providers).map(([id, label]) => ({ id, label })),
      }),
    );
    await use(page);
  },

  /* Fails any test whose page or frames log a console error or throw. */
  consoleErrors: [
    async ({ page, session }, use) => {
      const errors: string[] = [];
      /* Chrome logs the 401 a signed-out session answers /api/v1/auth/me with. */
      const ignored: RegExp[] =
        session === Session.SignedOut ? [UNAUTHORIZED_RESPONSE] : [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));

      await use({ ignore: (pattern) => ignored.push(pattern) });

      expect(
        errors.filter((text) => !ignored.some((pattern) => pattern.test(text))),
        'console errors in the page or its frames',
      ).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
