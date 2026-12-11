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

/* What DIAL Chat sends a Custom Viewer after the handshake and on a language change. */
const viewerData = (layout: Record<string, unknown>) => ({
  mimeType: 'application/json',
  visualizerData: {
    isPreview: false,
    layout: { width: 0, height: 0, currentLocale: 'en', dir: 'ltr', ...layout },
  },
});

test.describe('Custom Viewer in DIAL Chat', () => {
  test('completes the handshake and acknowledges the context DIAL Chat sends', async ({
    host,
  }) => {
    await host.open({ role: HostRole.Viewer, conversationId: 'conv-1' });

    await host.expectReceived(VisualizerConnectorEvents.Ready);
    await host.expectReceived(VisualizerConnectorEvents.ReadyToInteract);
    await expect(host.app.locator('#root > *').first()).toBeVisible();
    await expect
      .poll(() => host.requests())
      .toEqual([
        {
          type: VisualizerConnectorRequests.SendVisualizeData,
          acknowledged: true,
        },
      ]);
  });

  test('applies the theme DIAL Chat passes in the URL', async ({ host }) => {
    test.skip(!features.themes, 'The app has no DIAL themes.');
    await host.open({ role: HostRole.Viewer, theme: 'dark' });

    await expect(host.app.locator('html')).toHaveAttribute(
      'data-theme',
      'dark',
    );
  });

  test('follows the theme id in the data DIAL Chat sends', async ({ host }) => {
    test.skip(
      !features.hostThemeSync,
      'The app does not sync the theme from host data.',
    );
    await host.open({
      role: HostRole.Viewer,
      theme: 'light',
      autoSendData: false,
    });
    await host.expectReceived(VisualizerConnectorEvents.ReadyToInteract);

    await host.sendData(viewerData({ themeId: 'dark' }));

    await expect(host.app.locator('html')).toHaveAttribute(
      'data-theme',
      'dark',
    );
  });

  test('neither talks to nor obeys a page on another origin', async ({
    untrustedHost,
    consoleErrors,
  }) => {
    consoleErrors.ignore(TARGET_ORIGIN_MISMATCH);
    await untrustedHost.open({ theme: 'light' });
    await expect(untrustedHost.app.locator('#root > *').first()).toBeVisible();

    await untrustedHost.expectIgnored({
      type: `${APP_NAME}/${VisualizerConnectorRequests.SendVisualizeData}`,
      requestId: 'untrusted-1',
      payload: viewerData({ themeId: 'dark' }),
    });

    /* A viewer can obey without answering: the theme in the data must not apply. */
    if (features.hostThemeSync) {
      await expect(untrustedHost.app.locator('html')).toHaveAttribute(
        'data-theme',
        'light',
      );
    }
  });
});

describeEmbeddedApp({
  role: HostRole.Viewer,
  openInTheme: (host, themeId) =>
    host.open({ role: HostRole.Viewer, theme: themeId }),
});
