import type { ReactNode } from 'react';

import { useHost } from '../host/HostProvider';
import { RequireAuth } from './RequireAuth';

interface Props {
  children: ReactNode;
}

/**
 * `RequireAuth` for an application editor: it tells DIAL Chat when the session
 * resolves signed out, so the host explains the missing `ReadyToSave` instead
 * of reporting the editor as not ready. Report readiness again after sign-in.
 */
export const HostRequireAuth = ({ children }: Props) => {
  const { reportLoggedOut } = useHost();
  return <RequireAuth onSignedOut={reportLoggedOut}>{children}</RequireAuth>;
};
