import {
  AppsEditorEvents,
  AppsEditorMessages,
} from '@epam/ai-dial-visualizer-connector';

import { I18nKey } from '../src/i18n/i18n-keys';
import { HostRole } from './host/fake-host';
import { describeEmbeddedApp } from './support/embedded-tests';
import {
  expect,
  features,
  Session,
  t,
  TARGET_ORIGIN_MISMATCH,
  test,
} from './support/host-fixtures';
import { APP_NAME } from './support/host-servers';

/* DIAL Chat warns that the editor is unresponsive when nothing arrives within this time. */
const HOST_UNRESPONSIVE_MS = 15_000;

const SAVE_ANSWERS = [
  AppsEditorMessages.SaveSuccess,
  AppsEditorMessages.SaveError,
];

test.describe('Quick App editor in DIAL Chat', () => {
  test('reports ready to interact before DIAL Chat calls it unresponsive', async ({
    host,
  }) => {
    await host.open({ role: HostRole.Editor });

    await host.expectReceived(
      AppsEditorEvents.ReadyToInteract,
      HOST_UNRESPONSIVE_MS,
    );
    await expect(host.app.locator('#root > *').first()).toBeVisible();
  });

  test('answers every save DIAL Chat asks for', async ({ host }) => {
    await host.open({ role: HostRole.Editor });
    await host.expectReceived(AppsEditorEvents.ReadyToInteract);

    await host.triggerSave({ name: 'E2E application' });
    await expect
      .poll(async () =>
        (await host.receivedTypes()).filter((type) =>
          SAVE_ANSWERS.includes(type as AppsEditorMessages),
        ),
      )
      .toHaveLength(1);

    /* Preview sends TRIGGER_SAVE without the General step. */
    await host.triggerSave();
    await expect
      .poll(async () =>
        (await host.receivedTypes()).filter((type) =>
          SAVE_ANSWERS.includes(type as AppsEditorMessages),
        ),
      )
      .toHaveLength(2);
  });

  test('sends only messages DIAL Chat accepts', async ({ host }) => {
    await host.open({ role: HostRole.Editor });
    await host.expectReceived(AppsEditorEvents.ReadyToInteract);
    await host.triggerSave({ name: 'E2E application' });
    await expect
      .poll(async () =>
        (await host.receivedTypes()).some((type) =>
          SAVE_ANSWERS.includes(type as AppsEditorMessages),
        ),
      )
      .toBe(true);

    expect(await host.rejected()).toEqual([]);
  });

  test('tells the user it is not connected when DIAL Chat sends no application name', async ({
    host,
  }) => {
    await host.open({ role: HostRole.Editor, name: null });

    await expect(
      host.app.getByText(t(I18nKey.HostMisconfiguredTitle)),
    ).toBeVisible();
    expect(await host.receivedTypes()).toEqual([]);
  });

  test('applies the theme DIAL Chat passes in the URL', async ({ host }) => {
    test.skip(!features.themes, 'The app has no DIAL themes.');
    await host.open({ role: HostRole.Editor, theme: 'dark' });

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
    await untrustedHost.open({ applicationName: APP_NAME });
    await expect(untrustedHost.app.locator('#root > *').first()).toBeVisible();

    /* An editor that obeyed would answer the save, and Chrome would block that answer. */
    await untrustedHost.expectIgnored({
      type: AppsEditorMessages.TriggerSave,
      general: { name: 'Untrusted' },
    });
  });
});

test.describe('Quick App editor in DIAL Chat — signed out', () => {
  test.use({ session: Session.SignedOut });

  test('reports the signed-out session instead of ready to save', async ({
    host,
  }) => {
    test.skip(!features.bffSignIn, 'The app has no DIAL Chat BFF sign-in.');
    await host.open({ role: HostRole.Editor, authProvider: 'keycloak' });

    await host.expectReceived(AppsEditorEvents.LoggedOut);
    await expect(
      host.app.getByRole('button', { name: t('auth.signIn') }),
    ).toBeVisible();
    expect(await host.receivedTypes()).not.toContain(
      AppsEditorEvents.ReadyToSave,
    );
  });
});

describeEmbeddedApp({
  role: HostRole.Editor,
  openInTheme: (host, themeId) =>
    host.open({ role: HostRole.Editor, theme: themeId }),
});
