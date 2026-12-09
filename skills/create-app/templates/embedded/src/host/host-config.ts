/** Query parameters DIAL Chat appends to an embedded app's URL. Every one is optional. */
export enum HostQueryParam {
  ApplicationName = 'applicationName',
  ApplicationId = 'id',
  ConversationId = 'conversationId',
  Theme = 'theme',
  AuthProvider = 'authProvider',
  ApplicationCredentials = 'applicationCredentials',
  ExternalServiceLogin = 'externalServiceLogin',
}

export interface HostQuery {
  /** Application editors only: the message namespace, used verbatim. */
  applicationName?: string;
  applicationId?: string;
  /** Custom Viewers only: the open conversation. */
  conversationId?: string;
  themeId?: string;
  /** Identity provider the user signed in to DIAL Chat with; a hint for the app's own sign-in. */
  authProvider?: string;
  /** Application editors only: the host can open its application credentials form. */
  canRequestApplicationCredentials: boolean;
  /** Application editors only: the host can sign the user in to external services. */
  canRequestExternalServiceLogin: boolean;
}

export const readHostQuery = (search: string): HostQuery => {
  const params = new URLSearchParams(search);
  const read = (name: HostQueryParam): string | undefined =>
    params.get(name) || undefined;

  return {
    applicationName: read(HostQueryParam.ApplicationName),
    applicationId: read(HostQueryParam.ApplicationId),
    conversationId: read(HostQueryParam.ConversationId),
    themeId: read(HostQueryParam.Theme),
    authProvider: read(HostQueryParam.AuthProvider),
    canRequestApplicationCredentials:
      params.get(HostQueryParam.ApplicationCredentials) === 'true',
    canRequestExternalServiceLogin:
      params.get(HostQueryParam.ExternalServiceLogin) === 'true',
  };
};

/**
 * Normalizes the configured DIAL Chat origin. Returns undefined for a missing
 * value, a wildcard, or anything that is not an absolute http(s) URL.
 */
export const parseHostOrigin = (
  value: string | undefined,
): string | undefined => {
  if (!value) return undefined;

  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.origin
      : undefined;
  } catch {
    return undefined;
  }
};

/** False when the app is opened directly, outside DIAL Chat, for local development. */
export const isEmbeddedInHost = (): boolean => window.parent !== window;
