import { render, screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { useHost } from '../../host/HostProvider';
import { initializeI18n } from '../../i18n/config';
import { AuthEndpoint, clearCsrfToken, type UserProfile } from '../auth-api';
import { HostRequireAuth } from '../HostRequireAuth';
import { UserProvider } from '../UserProvider';

vi.mock('../../host/HostProvider', () => ({ useHost: vi.fn() }));

const user: UserProfile = {
  sub: 'user@example.com',
  providerId: 'keycloak',
  claims: {},
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const fetchMock = vi.fn<typeof fetch>();
const reportLoggedOut = vi.fn();

const serve = (me: UserProfile | null) => {
  fetchMock.mockImplementation((input) => {
    if (input === AuthEndpoint.Me) {
      return Promise.resolve(me ? jsonResponse(me) : jsonResponse({}, 401));
    }
    return Promise.resolve(jsonResponse([{ id: 'keycloak', label: 'Keycloak' }]));
  });
};

const renderGate = () =>
  render(
    <UserProvider>
      <HostRequireAuth>
        <p>Editor</p>
      </HostRequireAuth>
    </UserProvider>,
  );

describe('HostRequireAuth', () => {
  beforeAll(async () => {
    await initializeI18n();
  });

  beforeEach(() => {
    clearCsrfToken();
    fetchMock.mockReset();
    reportLoggedOut.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.mocked(useHost).mockReturnValue({
      reportLoggedOut,
    } as unknown as ReturnType<typeof useHost>);
  });

  it('tells the host when the session resolves signed out', async () => {
    serve(null);

    renderGate();

    expect(
      await screen.findByRole('button', { name: 'Keycloak' }),
    ).toBeInTheDocument();
    expect(reportLoggedOut).toHaveBeenCalledOnce();
  });

  it('does not report a signed-in user', async () => {
    serve(user);

    renderGate();

    expect(await screen.findByText('Editor')).toBeInTheDocument();
    expect(reportLoggedOut).not.toHaveBeenCalled();
  });
});
