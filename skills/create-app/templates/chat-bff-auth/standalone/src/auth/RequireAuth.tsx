import {
  LiveRegion,
  LiveRegionElement,
  LoginScreen,
  type LoginScreenProvider,
  NeutralButton,
  Spinner,
} from '@epam/ai-dial-ui-kit';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { I18nKey } from '../i18n/i18n-keys';
import { type AuthProvider, buildLoginUrl, getProviders } from './auth-api';
import {
  hasRecentRedirectAttempt,
  hasSignedOut,
  navigateToUrl,
  rememberRedirectAttempt,
} from './sign-in-state';
import { AuthStatus, useUser } from './UserProvider';

type ProvidersState =
  | { kind: 'loading' }
  | { kind: 'redirecting' }
  | { kind: 'failed' }
  | { kind: 'ready'; providers: AuthProvider[] };

const getStatusMessage = (state: ProvidersState): I18nKey | null => {
  switch (state.kind) {
    case 'loading':
      return I18nKey.AuthLoadingProviders;
    case 'redirecting':
      return I18nKey.AuthRedirecting;
    case 'failed':
      return I18nKey.AuthProvidersError;
    case 'ready':
      return state.providers.length === 0 ? I18nKey.AuthNoProviders : null;
  }
};

interface SignInScreenProps {
  logoSrc?: string;
}

/**
 * Sends the user to the only identity provider, or lists them when there are
 * several, after a sign-out, or when an automatic redirect came back without
 * a session.
 */
const SignInScreen = ({ logoSrc }: SignInScreenProps) => {
  const { t } = useTranslation();
  const [callbackUrl] = useState(() => window.location.href);
  const [state, setState] = useState<ProvidersState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let isActive = true;
    getProviders()
      .then((providers) => {
        if (!isActive) return;
        const [onlyProvider] = providers;
        if (
          providers.length === 1 &&
          onlyProvider &&
          !hasSignedOut() &&
          !hasRecentRedirectAttempt(callbackUrl)
        ) {
          rememberRedirectAttempt(callbackUrl);
          setState({ kind: 'redirecting' });
          navigateToUrl(buildLoginUrl(onlyProvider.id, callbackUrl));
          return;
        }
        setState({ kind: 'ready', providers });
      })
      .catch((error: unknown) => {
        if (!isActive) return;
        console.error('The sign-in options could not be loaded.', error);
        setState({ kind: 'failed' });
      });
    return () => {
      isActive = false;
    };
  }, [attempt, callbackUrl]);

  const handleRetry = () => {
    /* The retry button disappears; keep focus on the screen. */
    titleRef.current?.focus();
    setState({ kind: 'loading' });
    setAttempt((value) => value + 1);
  };

  const providers: LoginScreenProvider[] =
    state.kind === 'ready'
      ? state.providers.map(({ id, label }) => ({
          id,
          label,
          href: buildLoginUrl(id, callbackUrl),
        }))
      : [];
  const statusMessage = getStatusMessage(state);

  return (
    <LoginScreen
      logoSrc={logoSrc}
      title={t(I18nKey.AuthSignInTitle)}
      titleRef={titleRef}
      description={t(I18nKey.AuthSignInDescription)}
      providersLabel={t(I18nKey.AuthProvidersLabel)}
      providers={providers}
    >
      {/* Always mounted, so each state is announced. */}
      <LiveRegion
        as={LiveRegionElement.P}
        className="dial-body-text text-center text-primary"
      >
        {statusMessage && t(statusMessage)}
      </LiveRegion>
      {state.kind === 'failed' && (
        <NeutralButton label={t(I18nKey.AuthRetry)} onClick={handleRetry} />
      )}
    </LoginScreen>
  );
};

interface Props {
  children: ReactNode;
  /** Product mark on the sign-in screen. */
  logoSrc?: string;
}

/** Renders its children only for a signed-in user; otherwise starts the sign-in. */
export const RequireAuth = ({ children, logoSrc }: Props) => {
  const { t } = useTranslation();
  const { status } = useUser();

  if (status === AuthStatus.Loading) {
    return <Spinner fullScreen ariaLabel={t(I18nKey.AuthCheckingSession)} />;
  }
  if (status === AuthStatus.Unauthenticated) {
    return <SignInScreen logoSrc={logoSrc} />;
  }
  return children;
};
