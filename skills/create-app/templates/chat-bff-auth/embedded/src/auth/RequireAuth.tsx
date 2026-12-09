import {
  LiveRegion,
  LiveRegionElement,
  LiveRegionPoliteness,
  NeutralButton,
  PrimaryButton,
  Spinner,
  StateScreen,
} from '@epam/ai-dial-ui-kit';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { readHostQuery } from '../host/host-config';
import { I18nKey } from '../i18n/i18n-keys';
import { type AuthProvider, getProviders } from './auth-api';
import { closeSignInWindow, openSignInWindow } from './sign-in-window';
import { AuthStatus, useUser } from './UserProvider';

/** How often the frame asks the BFF whether the sign-in window has finished. */
export const SIGN_IN_POLL_INTERVAL_MS = 2_000;
/** After this long the frame says sign-in is taking longer and polls less often. */
export const SIGN_IN_SLOW_AFTER_MS = 60_000;
const SLOW_SIGN_IN_POLL_INTERVAL_MS = 5_000;

type ProvidersState =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'ready'; providers: AuthProvider[] };

enum SignInAttempt {
  Idle = 'idle',
  Waiting = 'waiting',
  Slow = 'slow',
  Blocked = 'blocked',
}

/* The provider the user signed in to DIAL Chat with, when the host named one this BFF offers. */
const findPreferredProvider = (
  providers: AuthProvider[],
  preferredId: string | undefined,
): AuthProvider | undefined =>
  preferredId ? providers.find(({ id }) => id === preferredId) : undefined;

/**
 * Signs the user in from inside DIAL Chat's iframe: a click opens the
 * provider's sign-in in a window of its own, and the frame polls the BFF
 * until the session exists. The host's `authProvider` hint, when it names one
 * of the BFF's providers, makes that the only option.
 */
const SignInScreen = () => {
  const { t } = useTranslation();
  const { refresh } = useUser();
  const [preferredId] = useState(
    () => readHostQuery(window.location.search).authProvider,
  );
  const [providersState, setProvidersState] = useState<ProvidersState>({
    kind: 'loading',
  });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [attempt, setAttempt] = useState(SignInAttempt.Idle);
  const [attemptId, setAttemptId] = useState(0);
  const signInWindowRef = useRef<Window | null>(null);
  const actionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isActive = true;
    getProviders()
      .then((providers) => {
        if (isActive) setProvidersState({ kind: 'ready', providers });
      })
      .catch((error: unknown) => {
        if (!isActive) return;
        console.error('The sign-in options could not be loaded.', error);
        setProvidersState({ kind: 'failed' });
      });
    return () => {
      isActive = false;
    };
  }, [loadAttempt]);

  /* Polls while a sign-in window is open; a session unmounts this screen, which stops it. */
  const isPolling =
    attempt === SignInAttempt.Waiting || attempt === SignInAttempt.Slow;
  useEffect(() => {
    if (!isPolling) return;
    let isActive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();

    const schedule = () => {
      const isSlow = Date.now() - startedAt >= SIGN_IN_SLOW_AFTER_MS;
      if (isSlow) setAttempt(SignInAttempt.Slow);
      timer = setTimeout(
        () => {
          void refresh().finally(() => {
            if (isActive) schedule();
          });
        },
        isSlow ? SLOW_SIGN_IN_POLL_INTERVAL_MS : SIGN_IN_POLL_INTERVAL_MS,
      );
    };
    schedule();

    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [isPolling, attemptId, refresh]);

  /* Best effort: the window normally closes itself on auth-complete.html. */
  useEffect(() => () => closeSignInWindow(signInWindowRef.current), []);

  const handleSignIn = (providerId: string) => {
    closeSignInWindow(signInWindowRef.current);
    const signInWindow = openSignInWindow(providerId);
    signInWindowRef.current = signInWindow;
    setAttempt(signInWindow ? SignInAttempt.Waiting : SignInAttempt.Blocked);
    setAttemptId((value) => value + 1);
  };

  const handleRetry = () => {
    /* The retry button disappears; keep focus on the sign-in options. */
    actionRef.current?.focus();
    setProvidersState({ kind: 'loading' });
    setLoadAttempt((value) => value + 1);
  };

  const providers =
    providersState.kind === 'ready' ? providersState.providers : [];
  const preferredProvider = findPreferredProvider(providers, preferredId);
  const isFailed = providersState.kind === 'failed';
  const hasNoProviders =
    providersState.kind === 'ready' && providers.length === 0;

  return (
    <StateScreen
      className="min-h-dvh bg-layer-raised px-6 py-8 text-center"
      title={t(I18nKey.AuthSignInTitle)}
      description={t(I18nKey.AuthSignInDescription)}
      action={
        <div
          ref={actionRef}
          tabIndex={-1}
          aria-busy={providersState.kind === 'loading' || isPolling}
          className="flex w-full max-w-105 flex-col items-center gap-5 outline-none"
        >
          {/* Always mounted, so each state is announced; empty while there is nothing to say. */}
          <LiveRegion
            as={LiveRegionElement.P}
            className="dial-body-text text-primary"
          >
            {providersState.kind === 'loading' &&
              t(I18nKey.AuthLoadingProviders)}
            {hasNoProviders && t(I18nKey.AuthNoProviders)}
            {attempt === SignInAttempt.Waiting && t(I18nKey.AuthWaiting)}
          </LiveRegion>
          <LiveRegion
            politeness={LiveRegionPoliteness.Assertive}
            as={LiveRegionElement.P}
            className="dial-small-text text-error"
          >
            {isFailed && t(I18nKey.AuthProvidersError)}
            {attempt === SignInAttempt.Blocked && t(I18nKey.AuthBlocked)}
            {attempt === SignInAttempt.Slow && t(I18nKey.AuthSlow)}
          </LiveRegion>
          {isFailed && (
            <NeutralButton
              className="min-h-11"
              label={t(I18nKey.AuthRetry)}
              onClick={handleRetry}
            />
          )}
          {preferredProvider ? (
            <PrimaryButton
              className="min-h-11"
              label={t(I18nKey.AuthSignIn)}
              onClick={() => handleSignIn(preferredProvider.id)}
            />
          ) : (
            providers.length > 0 && (
              <ul
                aria-label={t(I18nKey.AuthProvidersLabel)}
                className="m-0 flex w-full list-none flex-col gap-3 p-0"
              >
                {providers.map(({ id, label }) => (
                  <li key={id}>
                    <NeutralButton
                      className="min-h-11 w-full"
                      label={label}
                      onClick={() => handleSignIn(id)}
                    />
                  </li>
                ))}
              </ul>
            )
          )}
        </div>
      }
    />
  );
};

interface Props {
  children: ReactNode;
  /** Called each time the session resolves signed out; a Quick App reports it to the host. */
  onSignedOut?: () => void;
}

/** Renders its children only for a signed-in user; otherwise offers the sign-in. */
export const RequireAuth = ({ children, onSignedOut }: Props) => {
  const { t } = useTranslation();
  const { status } = useUser();
  const onSignedOutRef = useRef(onSignedOut);

  useEffect(() => {
    onSignedOutRef.current = onSignedOut;
  }, [onSignedOut]);

  useEffect(() => {
    if (status === AuthStatus.Unauthenticated) onSignedOutRef.current?.();
  }, [status]);

  if (status === AuthStatus.Loading) {
    return <Spinner fullScreen ariaLabel={t(I18nKey.AuthCheckingSession)} />;
  }
  if (status === AuthStatus.Unauthenticated) return <SignInScreen />;
  return children;
};
