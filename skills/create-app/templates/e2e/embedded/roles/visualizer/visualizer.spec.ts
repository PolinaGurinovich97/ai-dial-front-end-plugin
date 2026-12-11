import {
  VisualizerConnectorEvents,
  VisualizerConnectorRequests,
} from '@epam/ai-dial-visualizer-connector';

import { HostRole } from './host/fake-host';
import { describeEmbeddedApp } from './support/embedded-tests';
import {
  expect,
  features,
  TARGET_ORIGIN_MISMATCH,
  test,
} from './support/host-fixtures';
import { APP_NAME } from './support/host-servers';
import { APP_ORIGIN } from './support/servers';

/*
 * Sample host data. Replace `visualizerData` and the attachment with a real
 * attachment of the MIME type this visualizer renders, and assert what it
 * shows. Remove the describe block of the registration the visualizer does
 * not use, as its HostProvider does.
 */
const MIME_TYPE = 'application/json';
const layout = (themeId = 'light') => ({ width: 640, height: 360, themeId });

const attachmentData = (themeId?: string) => ({
  mimeType: MIME_TYPE,
  visualizerData: { layout: layout(themeId) },
});

/* The attachment a grouped item points to; the test answers it, so a visualizer can fetch it. */
const ATTACHMENT_URL = `${APP_ORIGIN}/e2e/attachment.json`;
const ATTACHMENT_BODY = { e2e: true };

const groupedData = (themeId?: string) => ({
  attachments: [
    { mimeType: MIME_TYPE, url: ATTACHMENT_URL, visualizerData: {} },
  ],
  layout: layout(themeId),
});

test.beforeEach(async ({ page }) => {
  await page.route(ATTACHMENT_URL, (route) =>
    route.fulfill({ json: ATTACHMENT_BODY }),
  );
});

test.describe('Visualizer in DIAL Chat', () => {
  test('completes the handshake DIAL Chat waits for', async ({ host }) => {
    await host.open({ role: HostRole.Visualizer });

    await host.expectReceived(VisualizerConnectorEvents.Ready);
    await host.expectReceived(VisualizerConnectorEvents.ReadyToInteract);
    await expect(host.app.locator('#root > *').first()).toBeVisible();
  });

  test('neither talks to nor obeys a page on another origin', async ({
    untrustedHost,
    consoleErrors,
  }) => {
    consoleErrors.ignore(TARGET_ORIGIN_MISMATCH);
    await untrustedHost.open();
    await expect(untrustedHost.app.locator('#root > *').first()).toBeVisible();

    await untrustedHost.expectIgnored({
      type: `${APP_NAME}/${VisualizerConnectorRequests.SendVisualizeData}`,
      requestId: 'untrusted-1',
      payload: attachmentData('dark'),
    });

    /* A visualizer can obey without answering: the theme in the layout must not apply. */
    if (features.hostThemeSync) {
      await expect(untrustedHost.app.locator('html')).toHaveAttribute(
        'data-theme',
        'light',
      );
    }
  });
});

test.describe('Visualizer registered by MIME type', () => {
  test('acknowledges the attachment DIAL Chat sends', async ({ host }) => {
    await host.open({ role: HostRole.Visualizer });

    await host.sendData(attachmentData());

    expect(await host.requests()).toEqual([
      {
        type: VisualizerConnectorRequests.SendVisualizeData,
        acknowledged: true,
      },
    ]);
  });

  test('follows the theme id in the layout', async ({ host }) => {
    test.skip(
      !features.hostThemeSync,
      'The app does not sync the theme from host data.',
    );
    await host.open({ role: HostRole.Visualizer });

    await host.sendData(attachmentData('dark'));

    await expect(host.app.locator('html')).toHaveAttribute(
      'data-theme',
      'dark',
    );
  });
});

test.describe('Visualizer registered per application', () => {
  test('acknowledges the grouped attachments DIAL Chat sends', async ({
    host,
  }) => {
    await host.open({ role: HostRole.Visualizer });

    await host.sendGroupedData(groupedData());

    expect(await host.requests()).toEqual([
      {
        type: VisualizerConnectorRequests.SendGroupedVisualizeData,
        acknowledged: true,
      },
    ]);
  });

  test('follows the theme id in the layout', async ({ host }) => {
    test.skip(
      !features.hostThemeSync,
      'The app does not sync the theme from host data.',
    );
    await host.open({ role: HostRole.Visualizer });

    await host.sendGroupedData(groupedData('dark'));

    await expect(host.app.locator('html')).toHaveAttribute(
      'data-theme',
      'dark',
    );
  });
});

describeEmbeddedApp({
  role: HostRole.Visualizer,
  /* A visualizer's URL carries no theme: DIAL Chat sends it in the layout. */
  openInTheme: async (host, themeId) => {
    await host.open({ role: HostRole.Visualizer });
    await host.sendData(attachmentData(themeId));
  },
});
