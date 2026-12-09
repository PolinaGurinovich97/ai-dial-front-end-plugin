import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initializeI18n } from '../../i18n/config';
import en from '../../i18n/en.json';
import {
  AuthEndpoint,
  type AuthProvider,
  buildLoginUrl,
  clearCsrfToken,
  type UserProfile,
} from '../auth-api';
import { RequireAuth } from '../RequireAuth';
import {
  navigateToUrl,
  rememberRedirectAttempt,
  rememberSignedOut,
} from '../sign-in-state';
import { UserProvider } from '../UserProvider';

vi.mock('../sign-in-state', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../sign-in-state')>()),
  navigateToUrl: vi.fn(),
}));

const user: UserProfile = {
  sub: 'user@example.com',
  providerId: 'keycloak',
  claims: {},
};
const keycloak: AuthProvider = { id: 'keycloak', label: 'Keycloak' };
const azure: AuthProvider = { id: 'azure-ad', label: 'Microsoft' };

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const fetchMock = vi.fn<typeof fetch>();

const serve = ({
  me = null,
  providers = [keycloak],
}: {
  me?: UserProfile | null;
  providers?: AuthProvider[] | 'error';
}) => {
  fetchMock.mockImplementation((input) => {
    if (input === AuthEndpoint.Me) {
      return Promise.resolve(me ? jsonResponse(me) : jsonResponse({}, 401));
    }
    if (input === AuthEndpoint.Providers) {
      return Promise.resolve(
        providers === 'error' ? jsonResponse({}, 503) : jsonResponse(providers),
      );
    }
    return Promise.reject(new Error(`Unexpected request: ${String(input)}`));
  });
};

const renderGate = () =>
  render(
    <UserProvider>
      <RequireAuth>
        <p>Protected content</p>
      </RequireAuth>
    </UserProvider>,
  );

const findProviderLink = (provider: AuthProvider) =>
  screen.findByRole('link', { name: provider.label });

describe('RequireAuth', () => {
  beforeAll(async () => {
    await initializeI18n();
  });

  beforeEach(() => {
    clearCsrfToken();
    fetchMock.mockReset();
    vi.mocked(navigateToUrl).mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('shows a spinner while the session loads, then the protected content', async () => {
    serve({ me: user });

    renderGate();

    expect(screen.getByLabelText(en.auth.checkingSession)).toBeInTheDocument();
    expect(await screen.findByText('Protected content')).toBeInTheDocument();
  });

  it('sends a signed-out user straight to the only provider', async () => {
    serve({});

    renderGate();

    expect(await screen.findByText(en.auth.redirecting)).toBeInTheDocument();
    expect(navigateToUrl).toHaveBeenCalledExactlyOnceWith(
      buildLoginUrl(keycloak.id, window.location.href),
    );
    expect(screen.queryByText('Protected content')).not.toBeInTheDocument();
  });

  it('lists the provider instead of redirecting again after a failed attempt', async () => {
    rememberRedirectAttempt(window.location.href);
    serve({});

    renderGate();

    expect(await findProviderLink(keycloak)).toHaveAttribute(
      'href',
      buildLoginUrl(keycloak.id, window.location.href),
    );
    expect(navigateToUrl).not.toHaveBeenCalled();
  });

  it('lists the provider after an explicit sign-out', async () => {
    rememberSignedOut();
    serve({});

    renderGate();

    expect(await findProviderLink(keycloak)).toBeInTheDocument();
    expect(navigateToUrl).not.toHaveBeenCalled();
  });

  it('lets the user choose between several providers', async () => {
    serve({ providers: [keycloak, azure] });

    renderGate();

    expect(await findProviderLink(keycloak)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: en.auth.signInTitle }),
    ).toBeInTheDocument();
    expect(await findProviderLink(azure)).toHaveAttribute(
      'href',
      buildLoginUrl(azure.id, window.location.href),
    );
    expect(navigateToUrl).not.toHaveBeenCalled();
  });

  it('says so when no provider is configured', async () => {
    serve({ providers: [] });

    renderGate();

    expect(await screen.findByText(en.auth.noProviders)).toBeInTheDocument();
  });

  it('offers a retry when the providers cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const userAction = userEvent.setup();
    serve({ providers: 'error' });

    renderGate();

    expect(await screen.findByText(en.auth.providersError)).toBeInTheDocument();
    serve({ providers: [keycloak, azure] });
    await userAction.click(screen.getByRole('button', { name: en.auth.retry }));

    expect(await findProviderLink(azure)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });
});
