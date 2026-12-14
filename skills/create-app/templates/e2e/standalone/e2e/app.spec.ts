import {
  Direction,
  expectAccessible,
  expectFitsViewport,
} from './support/checks';
import {
  AUTH_ENDPOINT,
  BFF_FAILURE_ERRORS,
  expect,
  features,
  Session,
  t,
  test,
  TEST_PROVIDERS,
} from './support/fixtures';
import { APP_ORIGIN } from './support/servers';

/* Each project (desktop, mobile, webkit in playwright.config.ts) runs every test below. */

/* A navigation the app should start at once; without a limit a broken app fails only at the test timeout. */
const URL_TIMEOUT_MS = 10_000;

test.describe('App', () => {
  test('starts without console errors', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('#root > *').first()).toBeVisible();
  });

  for (const direction of [Direction.Ltr, Direction.Rtl]) {
    test(`fits the viewport with large enough touch targets (${direction})`, async ({
      page,
    }) => {
      await page.goto('/');
      await expect(page.locator('#root > *').first()).toBeVisible();

      await expectFitsViewport(page, direction);
    });
  }

  test('has no axe violations', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#root > *').first()).toBeVisible();

    await expectAccessible(page);
  });

  test('has no axe violations in the dark theme', async ({ page }) => {
    test.skip(!features.themes, 'The app has no DIAL themes.');
    await page.goto('/?theme=dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await expectAccessible(page);
  });
});

test.describe('App — themes', () => {
  test.skip(!features.themes, 'The app has no DIAL themes.');

  test('applies the theme named in ?theme=', async ({ page }) => {
    await page.goto('/?theme=dark');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('keeps the stored theme across a reload', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.localStorage.setItem('theme', 'dark'));

    await page.reload();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('follows the operating system in system mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await page.evaluate(() => window.localStorage.setItem('theme', 'system'));

    await page.reload();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('falls back to the light theme for an unknown theme id', async ({
    page,
  }) => {
    await page.goto('/?theme=no-such-theme');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});

test.describe('Sign-in — signed in', () => {
  test.skip(!features.bffSignIn, 'The app has no DIAL Chat BFF sign-in.');

  test('shows the app without the sign-in screen', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('#root > *').first()).toBeVisible();
    await expect(
      page.getByRole('heading', { name: t('auth.signInTitle') }),
    ).toBeHidden();
  });
});

test.describe('Sign-in — signed out, one provider', () => {
  test.skip(!features.bffSignIn, 'The app has no DIAL Chat BFF sign-in.');
  test.use({ session: Session.SignedOut });

  test('sends the user straight to the only identity provider', async ({
    page,
  }) => {
    const [providerId] = Object.keys(TEST_PROVIDERS);
    await page.route(`${AUTH_ENDPOINT.Login}**`, (route) =>
      route.fulfill({ contentType: 'text/html', body: 'Identity provider' }),
    );

    await page.goto('/');

    await page.waitForURL(`${AUTH_ENDPOINT.Login}${providerId}?**`, {
      timeout: URL_TIMEOUT_MS,
    });
    expect(new URL(page.url()).searchParams.get('callbackUrl')).toBe(
      `${APP_ORIGIN}/`,
    );
  });

  test('lists the providers instead of looping when the sign-in comes back without a session', async ({
    page,
  }) => {
    let loginRequests = 0;
    /*
     * The provider returns to the app, but the BFF still has no session. A
     * page that navigates back stands in for the redirect: WebKit cannot
     * fulfil a mocked 3xx.
     */
    await page.route(`${AUTH_ENDPOINT.Login}**`, (route) => {
      loginRequests += 1;
      const callbackUrl =
        new URL(route.request().url()).searchParams.get('callbackUrl') ?? '/';
      return route.fulfill({
        contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(callbackUrl)})</script>`,
      });
    });

    await page.goto('/');

    const providerList = page.getByRole('list', {
      name: t('auth.providersLabel'),
    });
    for (const label of Object.values(TEST_PROVIDERS)) {
      await expect(
        providerList.getByRole('link', { name: label }),
      ).toBeVisible();
    }
    expect(loginRequests, 'automatic redirects to the provider').toBe(1);
  });
});

test.describe('Sign-in — signed out, several providers', () => {
  test.skip(!features.bffSignIn, 'The app has no DIAL Chat BFF sign-in.');
  const providers = { keycloak: 'Keycloak', 'azure-ad': 'Microsoft Entra ID' };
  test.use({ session: Session.SignedOut, providers });

  test('lets the user choose a provider and links each one to its sign-in', async ({
    page,
  }) => {
    await page.goto('/');

    const providerList = page.getByRole('list', {
      name: t('auth.providersLabel'),
    });
    for (const [id, label] of Object.entries(providers)) {
      const link = providerList.getByRole('link', { name: label });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute(
        'href',
        new RegExp(`/api/v1/auth/login/${id}\\?callbackUrl=`),
      );
    }
    expect(page.url()).toBe(`${APP_ORIGIN}/`);
  });
});

test.describe('Sign-in screen — accessibility and layout', () => {
  test.skip(!features.bffSignIn, 'The app has no DIAL Chat BFF sign-in.');
  test.use({
    session: Session.SignedOut,
    providers: { keycloak: 'Keycloak', 'azure-ad': 'Microsoft Entra ID' },
  });

  test('has no axe violations', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: t('auth.signInTitle') }),
    ).toBeVisible();

    await expectAccessible(page);
  });

  for (const direction of [Direction.Ltr, Direction.Rtl]) {
    test(`fits the viewport with large enough touch targets (${direction})`, async ({
      page,
    }) => {
      await page.goto('/');
      await expect(
        page.getByRole('heading', { name: t('auth.signInTitle') }),
      ).toBeVisible();

      await expectFitsViewport(page, direction);
    });
  }
});

const { failedResponse, networkFailure, sessionNotLoaded, providersNotLoaded } =
  BFF_FAILURE_ERRORS;

test.describe('BFF failures', () => {
  test.skip(!features.bffSignIn, 'The app has no DIAL Chat BFF sign-in.');

  test('shows a busy state while the session check is slow, then the app', async ({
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

    await page.goto('/');

    await expect(
      page.getByRole('img', { name: t('auth.checkingSession') }),
    ).toBeVisible();
    releaseSession();
    await expect(page.locator('#root > *').first()).toBeVisible();
    await expect(
      page.getByRole('img', { name: t('auth.checkingSession') }),
    ).toBeHidden();
  });

  for (const failure of ['a server error', 'no answer'] as const) {
    test(`offers sign-in when the session check gets ${failure}`, async ({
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
      /* Stay on the app: answer the automatic redirect to the only provider. */
      await page.route(`${AUTH_ENDPOINT.Login}**`, (route) =>
        route.fulfill({ contentType: 'text/html', body: 'Identity provider' }),
      );

      await page.goto('/');

      /* A failed check counts as signed out: the user can still sign in. */
      await page.waitForURL(`${AUTH_ENDPOINT.Login}**`, {
        timeout: URL_TIMEOUT_MS,
      });
    });
  }
});

test.describe('BFF failures — sign-in options', () => {
  test.skip(!features.bffSignIn, 'The app has no DIAL Chat BFF sign-in.');
  test.use({ session: Session.SignedOut });

  test('says the sign-in options failed to load and loads them on retry', async ({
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
    await page.route(`${AUTH_ENDPOINT.Login}**`, (route) =>
      route.fulfill({ contentType: 'text/html', body: 'Identity provider' }),
    );

    await page.goto('/');

    await expect(page.getByText(t('auth.providersError'))).toBeVisible();
    isFailing = false;
    await page.getByRole('button', { name: t('auth.retry') }).click();

    /* With one provider the retry goes on to it. */
    const [providerId] = Object.keys(TEST_PROVIDERS);
    await page.waitForURL(`${AUTH_ENDPOINT.Login}${providerId}?**`, {
      timeout: URL_TIMEOUT_MS,
    });
  });
});
