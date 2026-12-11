import { existsSync, readFileSync } from 'node:fs';

import type { AppsEditorHostMessage } from '@epam/ai-dial-visualizer-connector';
import {
  test as base,
  expect,
  type FrameLocator,
  type Page,
} from '@playwright/test';

import type { FakeHost, HostRole } from '../host/fake-host';
import { APP_NAME, APP_ORIGIN, UNTRUSTED_HOST_ORIGIN } from './servers';

const projectFile = (path: string): URL =>
  new URL(`../../${path}`, import.meta.url);

/** Which optional parts create-app added; tests for a missing part are skipped. */
export const features = {
  /** DIAL light and dark themes (src/theme). */
  themes: existsSync(projectFile('src/theme/DialThemeProvider.tsx')),
  /** The viewer or visualizer follows the theme id in the host's data. */
  hostThemeSync: existsSync(projectFile('src/host/HostThemeSync.tsx')),
  /** Sign-in with the session of DIAL Chat's BFF (src/auth). */
  bffSignIn: existsSync(projectFile('src/auth/RequireAuth.tsx')),
};

const messages: unknown = JSON.parse(
  readFileSync(projectFile('src/i18n/en.json'), 'utf8'),
);

/** The English text of an i18n key, such as `t(I18nKey.HostMisconfiguredTitle)`. */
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

export interface OpenHostOptions {
  role: HostRole;
  /** Defaults to the name the end-to-end build uses; `null` sends none. */
  name?: string | null;
  theme?: string;
  locale?: string;
  dir?: 'ltr' | 'rtl';
  applicationId?: string;
  conversationId?: string;
  authProvider?: string;
  /** Viewer only: false skips the data DIAL Chat sends after the handshake. */
  autoSendData?: boolean;
}

/** Drives the fake DIAL Chat host page (e2e/host/) and reads what it saw. */
export class HostDriver {
  constructor(private readonly page: Page) {}

  /** The app inside the host's iframe. */
  get app(): FrameLocator {
    return this.page.frameLocator('#frame-root iframe');
  }

  async open(options: OpenHostOptions): Promise<void> {
    const params = new URLSearchParams({ role: options.role });
    const name = options.name === undefined ? APP_NAME : options.name;
    if (name !== null) params.set('name', name);
    const optional: Record<string, string | undefined> = {
      theme: options.theme,
      locale: options.locale,
      dir: options.dir,
      id: options.applicationId,
      conversationId: options.conversationId,
      authProvider: options.authProvider,
      autoSendData:
        options.autoSendData === undefined
          ? undefined
          : String(options.autoSendData),
    };
    for (const [key, value] of Object.entries(optional)) {
      if (value !== undefined) params.set(key, value);
    }
    await this.page.goto(`/?${params.toString()}`);
  }

  /** Types of the messages the host accepted, in arrival order. */
  receivedTypes(): Promise<string[]> {
    return this.page.evaluate(() =>
      window.dialHost.received.map(({ type }) => type),
    );
  }

  /** Waits until the host has accepted a message of this type. */
  async expectReceived(type: string, timeout?: number): Promise<void> {
    await expect
      .poll(() => this.receivedTypes(), {
        message: `the host receives ${type}`,
        timeout,
      })
      .toContain(type);
  }

  /** Messages from the app that DIAL Chat's editor parser rejects. */
  rejected(): Promise<unknown[]> {
    return this.page.evaluate(() => window.dialHost.rejected);
  }

  requests(): Promise<FakeHost['requests']> {
    return this.page.evaluate(() => window.dialHost.requests);
  }

  triggerSave(general?: unknown): Promise<void> {
    return this.page.evaluate(
      (value) => window.dialHost.triggerSave(value),
      general,
    );
  }

  /** Toolset or external-service login results, as DIAL Chat sends them. */
  sendEditorMessage(message: AppsEditorHostMessage): Promise<void> {
    return this.page.evaluate(
      (value) => window.dialHost.sendEditorMessage(value),
      message,
    );
  }

  sendData(payload: unknown): Promise<void> {
    return this.page.evaluate(
      (value) => window.dialHost.sendData(value),
      payload,
    );
  }

  sendGroupedData(payload: unknown): Promise<void> {
    return this.page.evaluate(
      (value) => window.dialHost.sendGroupedData(value),
      payload,
    );
  }
}

/**
 * Drives the untrusted page (e2e/host/untrusted.html): the app embedded on an
 * origin it does not trust. `send` posts to the app with the wildcard target,
 * as a hostile page would.
 */
export class UntrustedHost {
  constructor(private readonly page: Page) {}

  get app(): FrameLocator {
    return this.page.frameLocator('iframe');
  }

  /** Opens the page; `appQuery` is the query the embedded app gets. */
  async open(appQuery: Record<string, string> = {}): Promise<void> {
    const search = new URLSearchParams(appQuery).toString();
    await this.page.goto(
      `${UNTRUSTED_HOST_ORIGIN}/untrusted.html${search ? `?${search}` : ''}`,
    );
  }

  send(message: unknown): Promise<void> {
    return this.page.evaluate(
      (value) => window.untrustedHost.send(value),
      message,
    );
  }

  received(): Promise<unknown[]> {
    return this.page.evaluate(() => window.untrustedHost.received);
  }

  /** Absence cannot be awaited: gives a reply time to arrive, then checks that none did. */
  async expectNothingReceived(waitMs = 1_000): Promise<void> {
    await this.page.waitForTimeout(waitMs);
    expect(
      await this.received(),
      'messages the app posted to an untrusted page',
    ).toEqual([]);
  }
}

/** The DIAL Chat BFF session the mocked `/api/v1/auth/*` endpoints report. */
export enum Session {
  SignedIn = 'signedIn',
  SignedOut = 'signedOut',
}

export const TEST_USER = {
  sub: 'e2e-user',
  providerId: 'keycloak',
  claims: { name: 'E2E User', email: 'e2e.user@example.com' },
};

export const TEST_PROVIDERS = [{ id: 'keycloak', label: 'Keycloak' }];

const UNAUTHORIZED_RESPONSE = /the server responded with a status of 401/;

/** Console errors and uncaught exceptions of the page and every frame in it. */
export interface ConsoleErrors {
  /** Stops a known, expected error from failing the test. */
  ignore: (pattern: RegExp) => void;
}

interface Fixtures {
  host: HostDriver;
  untrustedHost: UntrustedHost;
  session: Session;
  consoleErrors: ConsoleErrors;
}

export const test = base.extend<Fixtures>({
  session: [Session.SignedIn, { option: true }],

  /* Answers the BFF session endpoints, so apps with DIAL Chat sign-in run without chat-api. Unused otherwise. */
  page: async ({ page, session }, use) => {
    await page.route(`${APP_ORIGIN}/api/v1/auth/me`, (route) =>
      session === Session.SignedIn
        ? route.fulfill({
            json: TEST_USER,
            headers: { 'X-CSRF-Token': 'e2e-csrf-token' },
          })
        : route.fulfill({ status: 401, json: { message: 'Unauthorized' } }),
    );
    await page.route(`${APP_ORIGIN}/api/v1/auth/providers`, (route) =>
      route.fulfill({ json: TEST_PROVIDERS }),
    );
    await use(page);
  },

  host: async ({ page }, use) => {
    await use(new HostDriver(page));
  },

  untrustedHost: async ({ page }, use) => {
    await use(new UntrustedHost(page));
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
        'console errors in the host or the app',
      ).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Chrome's error when the app posts to its configured host while embedded elsewhere. */
export const TARGET_ORIGIN_MISMATCH =
  /does not match the recipient window's origin/;
