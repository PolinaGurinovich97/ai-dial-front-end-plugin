import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  getCurrentUser,
  logout,
  onUnauthorized,
  type UserProfile,
} from './auth-api';
import { clearSignInState, rememberSignedOut } from './sign-in-state';

export enum AuthStatus {
  Loading = 'loading',
  Authenticated = 'authenticated',
  Unauthenticated = 'unauthenticated',
}

type Session =
  | { status: AuthStatus.Loading | AuthStatus.Unauthenticated; user: null }
  | { status: AuthStatus.Authenticated; user: UserProfile };

export interface UserContextValue {
  status: AuthStatus;
  /** The signed-in user; `null` unless `status` is authenticated. */
  user: UserProfile | null;
  /** Asks the BFF for the session again. */
  refresh: () => Promise<void>;
  /** Ends the session; rejects, leaving the user signed in, when the BFF did not end it. */
  signOut: () => Promise<void>;
}

const UserContext = createContext<UserContextValue | null>(null);

const LOADING: Session = { status: AuthStatus.Loading, user: null };
const SIGNED_OUT: Session = { status: AuthStatus.Unauthenticated, user: null };

interface Props {
  children: ReactNode;
}

/**
 * Loads the DIAL Chat BFF session on mount and keeps it current: a 401 from
 * any `apiFetch` call makes it ask `/auth/me` again, and the session ends only
 * if that probe has none either.
 */
export const UserProvider = ({ children }: Props) => {
  const [session, setSession] = useState<Session>(LOADING);
  const probeRef = useRef<Promise<void> | null>(null);

  const refresh = useCallback(() => {
    probeRef.current ??= getCurrentUser()
      .then((user) => {
        setSession(
          user ? { status: AuthStatus.Authenticated, user } : SIGNED_OUT,
        );
      })
      .catch((error: unknown) => {
        console.error('The session could not be loaded.', error);
        setSession(SIGNED_OUT);
      })
      .finally(() => {
        probeRef.current = null;
      });
    return probeRef.current;
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(
    () =>
      onUnauthorized(() => {
        void refresh();
      }),
    [refresh],
  );

  useEffect(() => {
    if (session.status === AuthStatus.Authenticated) clearSignInState();
  }, [session.status]);

  const signOut = useCallback(async () => {
    await logout();
    rememberSignedOut();
    setSession(SIGNED_OUT);
  }, []);

  const value = useMemo(
    () => ({ status: session.status, user: session.user, refresh, signOut }),
    [session, refresh, signOut],
  );

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

export const useUser = (): UserContextValue => {
  const value = useContext(UserContext);
  if (!value) throw new Error('useUser must be used inside UserProvider.');
  return value;
};
