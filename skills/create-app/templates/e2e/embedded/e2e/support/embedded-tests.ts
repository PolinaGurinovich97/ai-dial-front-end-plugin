/*
 * Tests every embedded app runs, whatever its role: layout and accessibility
 * of the app inside the host, and how its DIAL Chat BFF sign-in copes with a
 * slow or failing BFF. A role spec calls `describeEmbeddedApp` once, with how
 * to show the app in a given theme.
 */
import { HostRole } from '../host/fake-host';
import { Direction, expectAccessible, expectFitsViewport } from './checks';
import {
  APP_FRAME,
  AUTH_ENDPOINT,
  BFF_FAILURE_ERRORS,
  expect,
  features,
  type HostDriver,
  Session,
  t,
  test,
  TEST_PROVIDERS,
} from './host-fixtures';

export interface EmbeddedAppOptions {
  role: HostRole;
  /** Opens the host with the app in the theme DIAL Chat would pass. */
  openInTheme: (host: HostDriver, themeId: string) => Promise<void>;
}

const { failedResponse, networkFailure, sessionNotLoaded, providersNotLoaded } =
  BFF_FAILURE_ERRORS;

export const describeEmbeddedApp = ({
  role,
  openInTheme,
}: EmbeddedAppOptions): void => {
  /* A visualizer gets its theme only from host data, through HostThemeSync. */
  const canShowDarkTheme =
    role === HostRole.Visualizer ? features.hostThemeSync : features.themes;

  test.describe('App in the host — layout and accessibility', () => {
    for (const direction of [Direction.Ltr, Direction.Rtl]) {
      test(`fits the frame with large enough touch targets (${direction})`, async ({
        host,
      }) => {
        await host.open({ role });
        await expect(host.app.locator('#root > *').first()).toBeVisible();

        await expectFitsViewport(await host.appFrame(), direction);
      });
    }

    test('has no axe violations', async ({ host, page }) => {
      await openInTheme(host, 'light');
      await expect(host.app.locator('#root > *').first()).toBeVisible();

      await expectAccessible(page, { frame: APP_FRAME });
    });

    test('has no axe violations in the dark theme', async ({ host, page }) => {
      test.skip(!canShowDarkTheme, 'The app cannot show the dark theme here.');
      await openInTheme(host, 'dark');
      await expect(host.app.locator('html')).toHaveAttribute(
        'data-theme',
        'dark',
      );

      await expectAccessible(page, { frame: APP_FRAME });
    });
  });

  test.describe('Sign-in screen in the host', () => {
    test.skip(!features.bffSignIn, 'The app has no DIAL Chat BFF sign-in.');
    test.use({ session: Session.SignedOut });

    test('has no axe violations and fits the frame', async ({ host, page }) => {
      await host.open({ role, authProvider: 'keycloak' });
      await expect(
        host.app.getByRole('button', { name: t('auth.signIn') }),
      ).toBeVisible();

      await expectAccessible(page, { frame: APP_FRAME });
      await expectFitsViewport(await host.appFrame());
    });
  });

  test.describe('BFF failures in the host', () => {
    test.skip(!features.bffSignIn, 'The app has no DIAL Chat BFF sign-in.');

    test('shows a busy state while the session check is slow, then the app', async ({
      host,
      page,
    }) => {
      let releaseSession = (): void => undefined;
      const sessionReleased = new Promise<void>((resolve) => {
        releaseSession = resolve;
      });
      await page.route(AUTH_ENDPOINT.Me, async (route) => {
        await sessionReleased;
        await route.fallback();
      });

      await host.open({ role });

      const busy = host.app.getByRole('img', {
        name: t('auth.checkingSession'),
      });
      await expect(busy).toBeVisible();
      releaseSession();
      await expect(busy).toBeHidden();
      await expect(host.app.locator('#root > *').first()).toBeVisible();
    });

    for (const failure of ['a server error', 'no answer'] as const) {
      test(`offers sign-in when the session check gets ${failure}`, async ({
        host,
        page,
        consoleErrors,
      }) => {
        consoleErrors.ignore(sessionNotLoaded);
        consoleErrors.ignore(failedResponse);
        consoleErrors.ignore(networkFailure);
        await page.route(AUTH_ENDPOINT.Me, (route) =>
          failure === 'a server error'
            ? route.fulfill({ status: 503, json: { message: 'Unavailable' } })
            : route.abort('failed'),
        );

        await host.open({ role, authProvider: 'keycloak' });

        /* A failed check counts as signed out: the user can still sign in. */
        await expect(
          host.app.getByRole('button', { name: t('auth.signIn') }),
        ).toBeVisible();
      });
    }

    test.describe('signed out', () => {
      test.use({ session: Session.SignedOut });

      test('says the sign-in options failed to load and loads them on retry', async ({
        host,
        page,
        consoleErrors,
      }) => {
        consoleErrors.ignore(providersNotLoaded);
        consoleErrors.ignore(failedResponse);
        let isFailing = true;
        await page.route(AUTH_ENDPOINT.Providers, (route) =>
          isFailing
            ? route.fulfill({ status: 503, json: { message: 'Unavailable' } })
            : route.fallback(),
        );

        /* No authProvider: the screen needs the provider list. */
        await host.open({ role });

        await expect(
          host.app.getByText(t('auth.providersError')),
        ).toBeVisible();
        isFailing = false;
        await host.app.getByRole('button', { name: t('auth.retry') }).click();

        /* Without a provider from the host, each provider gets its own button. */
        const providerList = host.app.getByRole('list', {
          name: t('auth.providersLabel'),
        });
        for (const label of Object.values(TEST_PROVIDERS)) {
          await expect(
            providerList.getByRole('button', { name: label }),
          ).toBeVisible();
        }
      });
    });
  });
};
