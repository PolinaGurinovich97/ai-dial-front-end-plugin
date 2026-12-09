import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { initializeI18n } from '../../i18n/config';
import en from '../../i18n/en.json';
import {
  AuthEndpoint,
  type AuthProvider,
  clearCsrfToken,
  type UserProfile,
} from '../auth-api';
import {
  RequireAuth,
  SIGN_IN_POLL_INTERVAL_MS,
  SIGN_IN_SLOW_AFTER_MS,
} from '../RequireAuth';
import { buildSignInWindowUrl } from '../sign-in-window';
import { UserProvider } from '../UserProvider';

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
let hasSession = false;

const serve = (providers: AuthProvider[] | 'error') => {
  fetchMock.mockImplementation((input) => {
    if (input === AuthEndpoint.Me) {
      return Promise.resolve(
        hasSession ? jsonResponse(user) : jsonResponse({}, 401),
      );
    }
    if (input === AuthEndpoint.Providers) {
      return Promise.resolve(
        providers === 'error' ? jsonResponse({}, 503) : jsonResponse(providers),
      );
    }
    return Promise.reject(new Error(`Unexpected request: ${String(input)}`));
  });
};

const renderGate = (onSignedOut?: () => void) =>
  render(
    <UserProvider>
      <RequireAuth onSignedOut={onSignedOut}>
        <p>Protected content</p>
      </RequireAuth>
    </UserProvider>,
  );

const setHostQuery = (search: string) =>
  window.history.replaceState(null, '', `/${search}`);

const fakeWindow = () => ({ close: vi.fn() }) as unknown as Window;

describe('embedded RequireAuth', () => {
  beforeAll(async () => {
    await initializeI18n();
  });

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    hasSession = false;
    clearCsrfToken();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    setHostQuery('');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the protected content for a signed-in user', async () => {
    hasSession = true;
    serve([keycloak]);
    const onSignedOut = vi.fn();

    renderGate(onSignedOut);

    expect(screen.getByLabelText(en.auth.checkingSession)).toBeInTheDocument();
    expect(await screen.findByText('Protected content')).toBeInTheDocument();
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  it('reports a signed-out session and lists the providers', async () => {
    serve([keycloak, azure]);
    const onSignedOut = vi.fn();

    renderGate(onSignedOut);

    expect(
      await screen.findByRole('button', { name: azure.label }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: keycloak.label })).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 1, name: en.auth.signInTitle }),
    ).toBeInTheDocument();
    expect(onSignedOut).toHaveBeenCalledOnce();
  });

  it('offers only the provider the host named', async () => {
    setHostQuery('?authProvider=azure-ad');
    serve([keycloak, azure]);

    renderGate();

    expect(
      await screen.findByRole('button', { name: en.auth.signIn }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: keycloak.label }),
    ).not.toBeInTheDocument();
  });

  it('signs in through a window of its own and picks the session up', async () => {
    const userAction = userEvent.setup({
      advanceTimers: vi.advanceTimersByTime,
    });
    const signInWindow = fakeWindow();
    const open = vi.spyOn(window, 'open').mockReturnValue(signInWindow);
    serve([keycloak]);

    renderGate();
    await userAction.click(
      await screen.findByRole('button', { name: keycloak.label }),
    );

    expect(open).toHaveBeenCalledWith(
      buildSignInWindowUrl(keycloak.id),
      expect.any(String),
      expect.stringContaining('popup'),
    );
    expect(buildSignInWindowUrl(keycloak.id)).toContain(
      encodeURIComponent(`${window.location.origin}/auth-complete.html`),
    );
    expect(screen.getByText(en.auth.waiting)).toBeInTheDocument();

    hasSession = true;
    await act(() => vi.advanceTimersByTimeAsync(SIGN_IN_POLL_INTERVAL_MS));

    expect(await screen.findByText('Protected content')).toBeInTheDocument();
    expect(signInWindow.close).toHaveBeenCalled();
  });

  it('says so when the browser blocks the sign-in window', async () => {
    const userAction = userEvent.setup({
      advanceTimers: vi.advanceTimersByTime,
    });
    vi.spyOn(window, 'open').mockReturnValue(null);
    serve([keycloak]);

    renderGate();
    await userAction.click(
      await screen.findByRole('button', { name: keycloak.label }),
    );

    expect(screen.getByText(en.auth.blocked)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: keycloak.label }),
    ).toBeInTheDocument();
  });

  it('says so when signing in takes long, and keeps waiting', async () => {
    const userAction = userEvent.setup({
      advanceTimers: vi.advanceTimersByTime,
    });
    vi.spyOn(window, 'open').mockReturnValue(fakeWindow());
    serve([keycloak]);

    renderGate();
    await userAction.click(
      await screen.findByRole('button', { name: keycloak.label }),
    );
    await act(() =>
      vi.advanceTimersByTimeAsync(
        SIGN_IN_SLOW_AFTER_MS + SIGN_IN_POLL_INTERVAL_MS,
      ),
    );

    expect(screen.getByText(en.auth.slow)).toBeInTheDocument();

    hasSession = true;
    await act(() => vi.advanceTimersByTimeAsync(SIGN_IN_POLL_INTERVAL_MS * 3));
    expect(await screen.findByText('Protected content')).toBeInTheDocument();
  });

  it('says so when no provider is configured', async () => {
    serve([]);

    renderGate();

    expect(await screen.findByText(en.auth.noProviders)).toBeInTheDocument();
  });

  it('offers a retry when the providers cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const userAction = userEvent.setup({
      advanceTimers: vi.advanceTimersByTime,
    });
    serve('error');

    renderGate();

    expect(await screen.findByText(en.auth.providersError)).toBeInTheDocument();
    serve([keycloak, azure]);
    await userAction.click(screen.getByRole('button', { name: en.auth.retry }));

    expect(
      await screen.findByRole('button', { name: azure.label }),
    ).toBeInTheDocument();
    expect(screen.queryByText(en.auth.providersError)).not.toBeInTheDocument();
  });
});
