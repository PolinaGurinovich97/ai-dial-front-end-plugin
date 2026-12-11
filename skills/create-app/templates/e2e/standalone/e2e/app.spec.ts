import {
  AUTH_ENDPOINT,
  expect,
  features,
  Session,
  t,
  test,
  TEST_PROVIDERS,
} from './support/fixtures';
import { APP_ORIGIN } from './support/servers';

/* The narrowest phone width DIAL apps support. */
const PHONE_VIEWPORT = { width: 360, height: 740 };

test.describe('App', () => {
  test('starts without console errors', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('#root > *').first()).toBeVisible();
  });

  test('fits a 360px-wide screen without horizontal scrolling', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE_VIEWPORT);
    await page.goto('/');
    await expect(page.locator('#root > *').first()).toBeVisible();

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, 'pixels of horizontal overflow').toBeLessThanOrEqual(0);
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

    await page.waitForURL(`${AUTH_ENDPOINT.Login}${providerId}?**`);
    expect(new URL(page.url()).searchParams.get('callbackUrl')).toBe(
      `${APP_ORIGIN}/`,
    );
  });

  test('lists the providers instead of looping when the sign-in comes back without a session', async ({
    page,
  }) => {
    let loginRequests = 0;
    /* The provider returns to the app, but the BFF still has no session. */
    await page.route(`${AUTH_ENDPOINT.Login}**`, (route) => {
      loginRequests += 1;
      const callbackUrl = new URL(route.request().url()).searchParams.get(
        'callbackUrl',
      );
      return route.fulfill({
        status: 302,
        headers: { Location: callbackUrl ?? '/' },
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
