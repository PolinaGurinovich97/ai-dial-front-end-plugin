/*
 * Fixtures for embedded apps: the common ones (e2e/support/fixtures.ts) plus
 * drivers for the fake DIAL Chat host and the untrusted page.
 */
import type { AppsEditorHostMessage } from '@epam/ai-dial-visualizer-connector';
import { expect, type FrameLocator, type Page } from '@playwright/test';

import type { FakeHost, HostRole } from '../host/fake-host';
import { test as base } from './fixtures';
import { APP_NAME, UNTRUSTED_HOST_ORIGIN } from './host-servers';

export * from './fixtures';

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

interface HostFixtures {
  host: HostDriver;
  untrustedHost: UntrustedHost;
}

export const test = base.extend<HostFixtures>({
  host: async ({ page }, use) => {
    await use(new HostDriver(page));
  },

  untrustedHost: async ({ page }, use) => {
    await use(new UntrustedHost(page));
  },
});

/** Chrome's error when the app posts to its configured host while embedded elsewhere. */
export const TARGET_ORIGIN_MISMATCH =
  /does not match the recipient window's origin/;
