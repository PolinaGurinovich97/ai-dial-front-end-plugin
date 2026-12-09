import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ApiError,
  apiFetch,
  apiJson,
  AuthEndpoint,
  buildLoginUrl,
  clearCsrfToken,
  getCsrfToken,
  getCurrentUser,
  logout,
  onUnauthorized,
  UnauthorizedError,
  type UserProfile,
} from '../auth-api';

const user: UserProfile = {
  sub: 'user@example.com',
  providerId: 'keycloak',
  claims: { name: 'User' },
};

const jsonResponse = (
  body: unknown,
  { status = 200, csrf }: { status?: number; csrf?: string } = {},
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
    },
  });

const csrfRejection = () =>
  jsonResponse(
    { code: 'CSRF_INVALID', message: 'Invalid CSRF token', statusCode: 403 },
    { status: 403 },
  );

const fetchMock = vi.fn<typeof fetch>();

const sentHeaders = (call: number) =>
  new Headers(fetchMock.mock.calls[call]?.[1]?.headers);

describe('auth-api', () => {
  beforeEach(() => {
    clearCsrfToken();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('loads the user and sends the CSRF token on unsafe requests only', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(user, { csrf: 'token-1' }));
    fetchMock.mockResolvedValue(jsonResponse({}));

    await expect(getCurrentUser()).resolves.toEqual(user);
    await apiFetch('/api/v1/conversations');
    await apiFetch('/api/v1/conversations', { method: 'POST', body: '{}' });

    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      credentials: 'include',
    });
    expect(sentHeaders(1).get('X-CSRF-Token')).toBeNull();
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      credentials: 'include',
    });
    expect(sentHeaders(2).get('X-CSRF-Token')).toBe('token-1');
  });

  it('answers null for a missing session without reporting it as expired', async () => {
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);
    fetchMock.mockResolvedValue(jsonResponse({}, { status: 401 }));

    await expect(getCurrentUser()).resolves.toBeNull();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('keeps the token the BFF rotates', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { csrf: 'rotated' }));
    fetchMock.mockResolvedValue(jsonResponse({}));

    await apiFetch('/api/v1/models');
    await apiFetch('/api/v1/models', { method: 'PUT', body: '{}' });

    expect(getCsrfToken()).toBe('rotated');
    expect(sentHeaders(1).get('X-CSRF-Token')).toBe('rotated');
  });

  it('reports a 401 to the listeners and throws UnauthorizedError', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(user, { csrf: 'token-1' }));
    await getCurrentUser();
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);
    fetchMock.mockResolvedValue(jsonResponse({}, { status: 401 }));

    await expect(apiFetch('/api/v1/models')).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
    expect(listener).toHaveBeenCalledOnce();
    expect(getCsrfToken()).toBeNull();

    unsubscribe();
    await expect(apiFetch('/api/v1/models')).rejects.toThrow();
    expect(listener).toHaveBeenCalledOnce();
  });

  it('refreshes a rejected CSRF token once and retries the request', async () => {
    fetchMock
      .mockResolvedValueOnce(csrfRejection())
      .mockResolvedValueOnce(jsonResponse(user, { csrf: 'fresh' }))
      .mockResolvedValueOnce(jsonResponse({ saved: true }));

    const response = await apiFetch('/api/v1/conversations', {
      method: 'POST',
      body: '{}',
    });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(AuthEndpoint.Me);
    expect(sentHeaders(2).get('X-CSRF-Token')).toBe('fresh');
  });

  it('returns a second CSRF rejection instead of retrying again', async () => {
    fetchMock
      .mockResolvedValueOnce(csrfRejection())
      .mockResolvedValueOnce(jsonResponse(user, { csrf: 'fresh' }))
      .mockResolvedValueOnce(csrfRejection());

    const response = await apiFetch('/api/v1/conversations', {
      method: 'DELETE',
    });

    expect(response.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('throws ApiError for a failed JSON request', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, { status: 502 }));

    await expect(apiJson('/api/v1/models')).rejects.toEqual(
      new ApiError('/api/v1/models', 502),
    );
  });

  it('builds the BFF login URL with an encoded callback', () => {
    expect(
      buildLoginUrl('azure-ad', 'http://127.0.0.1:5173/items?id=1#top'),
    ).toBe(
      '/api/v1/auth/login/azure-ad?callbackUrl=http%3A%2F%2F127.0.0.1%3A5173%2Fitems%3Fid%3D1%23top',
    );
  });

  it('logs out with the CSRF token and does not follow the redirect', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(user, { csrf: 'token-1' }));
    await getCurrentUser();
    fetchMock.mockResolvedValue({
      type: 'opaqueredirect',
      ok: false,
      status: 0,
    } as Response);

    await logout();

    expect(fetchMock.mock.calls[1]?.[0]).toBe(AuthEndpoint.Logout);
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: 'POST',
      redirect: 'manual',
    });
    expect(sentHeaders(1).get('X-CSRF-Token')).toBe('token-1');
    expect(getCsrfToken()).toBeNull();
  });

  it('rejects a logout the BFF refused', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, { status: 403 }));

    await expect(logout()).rejects.toBeInstanceOf(ApiError);
  });
});
