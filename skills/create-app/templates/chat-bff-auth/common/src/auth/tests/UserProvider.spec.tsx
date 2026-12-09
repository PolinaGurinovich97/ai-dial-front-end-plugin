import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  apiFetch,
  AuthEndpoint,
  clearCsrfToken,
  type UserProfile,
} from '../auth-api';
import {
  hasSignedOut,
  REDIRECT_ATTEMPT_STORAGE_KEY,
  SIGNED_OUT_STORAGE_KEY,
} from '../sign-in-state';
import { AuthStatus, UserProvider, useUser } from '../UserProvider';

const user: UserProfile = {
  sub: 'user@example.com',
  providerId: 'keycloak',
  claims: {},
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'csrf' },
  });

const fetchMock = vi.fn<typeof fetch>();

const SessionProbe = () => {
  const { status, user: currentUser, signOut } = useUser();
  const handleSignOut = () => {
    signOut().catch(() => undefined);
  };
  return (
    <>
      <p>{`status: ${status}`}</p>
      <p>{`user: ${currentUser?.sub ?? 'none'}`}</p>
      <button type="button" onClick={handleSignOut}>
        Sign out
      </button>
    </>
  );
};

const renderProvider = () =>
  render(
    <UserProvider>
      <SessionProbe />
    </UserProvider>,
  );

const expectStatus = async (status: AuthStatus) => {
  expect(await screen.findByText(`status: ${status}`)).toBeInTheDocument();
};

describe('UserProvider', () => {
  beforeEach(() => {
    clearCsrfToken();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('starts loading and becomes authenticated with the BFF user', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(user)));

    renderProvider();

    expect(
      screen.getByText(`status: ${AuthStatus.Loading}`),
    ).toBeInTheDocument();
    await expectStatus(AuthStatus.Authenticated);
    expect(screen.getByText(`user: ${user.sub}`)).toBeInTheDocument();
  });

  it('is unauthenticated when the BFF has no session', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({}, 401)));

    renderProvider();

    await expectStatus(AuthStatus.Unauthenticated);
    expect(screen.getByText('user: none')).toBeInTheDocument();
  });

  it('is unauthenticated and logs when the session cannot be loaded', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    renderProvider();

    await expectStatus(AuthStatus.Unauthenticated);
    expect(consoleError).toHaveBeenCalled();
  });

  it('clears the sign-in markers once a session exists', async () => {
    window.sessionStorage.setItem(SIGNED_OUT_STORAGE_KEY, '1');
    window.sessionStorage.setItem(REDIRECT_ATTEMPT_STORAGE_KEY, '{}');
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(user)));

    renderProvider();

    await expectStatus(AuthStatus.Authenticated);
    expect(window.sessionStorage.getItem(SIGNED_OUT_STORAGE_KEY)).toBeNull();
    expect(
      window.sessionStorage.getItem(REDIRECT_ATTEMPT_STORAGE_KEY),
    ).toBeNull();
  });

  it('keeps the session when the BFF still has it after a 401', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(user)));
    renderProvider();
    await expectStatus(AuthStatus.Authenticated);

    fetchMock.mockImplementation((input) =>
      Promise.resolve(
        input === AuthEndpoint.Me ? jsonResponse(user) : jsonResponse({}, 401),
      ),
    );
    await act(() => expect(apiFetch('/api/v1/models')).rejects.toThrow());

    await expectStatus(AuthStatus.Authenticated);
    expect(fetchMock).toHaveBeenLastCalledWith(
      AuthEndpoint.Me,
      expect.anything(),
    );
  });

  it('ends the session when the probe after a 401 finds none', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(user)));
    renderProvider();
    await expectStatus(AuthStatus.Authenticated);

    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({}, 401)));
    await act(() => expect(apiFetch('/api/v1/models')).rejects.toThrow());

    await expectStatus(AuthStatus.Unauthenticated);
  });

  it('signs out and remembers it', async () => {
    const userAction = userEvent.setup();
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(user)));
    renderProvider();
    await expectStatus(AuthStatus.Authenticated);

    fetchMock.mockResolvedValue({
      type: 'opaqueredirect',
      ok: false,
      status: 0,
    } as Response);
    await userAction.click(screen.getByRole('button', { name: 'Sign out' }));

    await expectStatus(AuthStatus.Unauthenticated);
    expect(hasSignedOut()).toBe(true);
  });

  it('stays signed in when the BFF refuses the sign-out', async () => {
    const userAction = userEvent.setup();
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(user)));
    renderProvider();
    await expectStatus(AuthStatus.Authenticated);

    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({}, 500)));
    await userAction.click(screen.getByRole('button', { name: 'Sign out' }));

    await expectStatus(AuthStatus.Authenticated);
    expect(hasSignedOut()).toBe(false);
  });

  it('throws when used outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useUser())).toThrow(
      'useUser must be used inside UserProvider.',
    );
  });
});
