import { buildLoginUrl } from './auth-api';

/*
 * An identity provider refuses to render inside DIAL Chat's iframe, so an
 * embedded app signs in in a window of its own, as DIAL Chat's overlay does.
 * That window is first-party on the app's origin: the BFF sets the session
 * cookie there, then returns the window to `auth-complete.html`, which closes
 * it. The iframe learns of the session by polling `/auth/me`, because the
 * provider's pages may cut the link between the two windows.
 */

/** The page the BFF returns the sign-in window to; it closes the window. */
export const AUTH_COMPLETE_PAGE = 'auth-complete.html';

const SIGN_IN_WINDOW_NAME = 'dial-sign-in';
const SIGN_IN_WINDOW_FEATURES = 'popup,width=520,height=720';

export const buildSignInWindowUrl = (providerId: string): string =>
  buildLoginUrl(
    providerId,
    new URL(
      `${import.meta.env.BASE_URL}${AUTH_COMPLETE_PAGE}`,
      window.location.origin,
    ).href,
  );

/**
 * Opens the provider's sign-in in a window of its own. Call it straight from
 * a click handler, or the browser blocks the window. Returns `null` when the
 * browser blocked it.
 */
export const openSignInWindow = (providerId: string): Window | null =>
  window.open(
    buildSignInWindowUrl(providerId),
    SIGN_IN_WINDOW_NAME,
    SIGN_IN_WINDOW_FEATURES,
  );

export const closeSignInWindow = (signInWindow: Window | null): void => {
  try {
    signInWindow?.close();
  } catch {
    /* The provider's pages may have cut the link to the window; it closes itself. */
  }
};
