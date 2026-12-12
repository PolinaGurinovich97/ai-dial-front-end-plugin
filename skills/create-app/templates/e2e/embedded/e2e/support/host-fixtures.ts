/*
 * Fixtures for embedded apps: the common ones (e2e/support/fixtures.ts) plus
 * drivers for the fake DIAL Chat host and the untrusted page.
 */
import type { AppsEditorHostMessage } from '@epam/ai-dial-visualizer-connector';
import {
  expect,
  type Frame,
  type FrameLocator,
  type Page,
} from '@playwright/test';

import type { FakeHost, HostRole } from '../host/fake-host';
import { test as base } from './fixtures';
import { APP_NAME, UNTRUSTED_HOST_ORIGIN } from './host-servers';

export * from './fixtures';

/** The iframe the fake host renders the app in. */
export const APP_FRAME = '#frame-root iframe';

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
    return this.page.frameLocator(APP_FRAME);
  }

  /** The app's frame, for checks that run in its document. */
  async appFrame(): Promise<Frame> {
    const frame = await this.page.locator(APP_FRAME).elementHandle();
    const content = await frame?.contentFrame();
    if (!content) throw new Error('The host has no app frame.');
    return content;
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
 * The browser's error when the app posts to its configured host while
 * embedded elsewhere, in Chromium and in WebKit wording.
 */
export const TARGET_ORIGIN_MISMATCH =
  /does not match the recipient window's origin|Unable to post message to .+ Recipient has origin/;

/*
 * The app is quiet once no post is blocked for QUIET_MS; it must get quiet
 * within SETTLE_TIMEOUT_MS. A reply has REPLY_WAIT_MS to arrive.
 */
const QUIET_MS = 1_000;
const SETTLE_TIMEOUT_MS = 15_000;
const REPLY_WAIT_MS = 1_000;

/**
 * Drives the untrusted page (e2e/host/untrusted.html): the app embedded on an
 * origin it does not trust. `send` posts to the app with the wildcard target,
 * as a hostile page would.
 *
 * The app still posts to its configured host, and Chrome blocks each post
 * with a console error (TARGET_ORIGIN_MISMATCH). Counting those shows whether
 * the app tried to answer a message, even though no answer arrives here.
 */
export class UntrustedHost {
  private blockedPosts = 0;

  constructor(private readonly page: Page) {
    page.on('console', (message) => {
      if (TARGET_ORIGIN_MISMATCH.test(message.text())) this.blockedPosts += 1;
    });
  }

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

  /*
   * Waits until the app stops posting on its own: start-up announcements, and
   * state it reports once loaded (an editor's ReadyToSave, validity, dirty
   * state). Fails if it never gets quiet, since then a reply could not be
   * told apart.
   */
  private async waitUntilQuiet(): Promise<void> {
    const deadline = Date.now() + SETTLE_TIMEOUT_MS;
    let count = this.blockedPosts;
    for (;;) {
      await this.page.waitForTimeout(QUIET_MS);
      if (this.blockedPosts === count) return;
      if (Date.now() > deadline) {
        throw new Error(
          `The app kept posting to its host for ${SETTLE_TIMEOUT_MS} ms, so an answer to the untrusted message could not be told apart.`,
        );
      }
      count = this.blockedPosts;
    }
  }

  /**
   * Posts `message` from the untrusted page and checks that the app ignored
   * it: nothing reached this page, and the app did not try to answer its
   * configured host either. It first waits until the app stops posting on its
   * own, and absence cannot be awaited, so it then waits a moment. Check the
   * visible effect of the message too, such as the theme.
   */
  async expectIgnored(message: unknown): Promise<void> {
    await expect
      .poll(() => this.blockedPosts, {
        message: 'the app announces itself to its configured host only',
      })
      .toBeGreaterThan(0);
    await this.waitUntilQuiet();
    const before = this.blockedPosts;

    await this.send(message);
    await this.page.waitForTimeout(REPLY_WAIT_MS);

    expect(
      await this.received(),
      'messages the app posted to the untrusted page',
    ).toEqual([]);
    expect(
      this.blockedPosts - before,
      'answers the app tried to send after the untrusted message',
    ).toBe(0);
  }
}

/*
 * The host's own console noise, not the app's: VisualizerConnector (DIAL
 * Chat's code) puts `allow-presentation` in the sandbox of viewer and
 * visualizer frames, and WebKit logs that it does not know the flag. Safari
 * shows the same error in a real DIAL Chat; the flag is ignored, nothing
 * breaks.
 */
const HOST_CONSOLE_NOISE = [/'allow-presentation' is an invalid sandbox flag/];

interface HostFixtures {
  host: HostDriver;
  untrustedHost: UntrustedHost;
  ignoreHostNoise: void;
}

export const test = base.extend<HostFixtures>({
  host: async ({ page }, use) => {
    await use(new HostDriver(page));
  },

  untrustedHost: async ({ page }, use) => {
    await use(new UntrustedHost(page));
  },

  ignoreHostNoise: [
    async ({ consoleErrors }, use) => {
      HOST_CONSOLE_NOISE.forEach((pattern) => consoleErrors.ignore(pattern));
      await use();
    },
    { auto: true },
  ],
});
