import { ErrorBoundary } from '@epam/ai-dial-ui-kit';
import type { FC, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { I18nKey } from '../i18n/i18n-keys';

interface RootErrorBoundaryProps {
  children: ReactNode;
}

/*
 * The last line of defence: a render error anywhere below replaces the app with
 * a recovery screen instead of a blank page. No `onReset`, so the kit boundary
 * reloads the page, since application state may be corrupt.
 */
export const RootErrorBoundary: FC<RootErrorBoundaryProps> = ({ children }) => {
  const { t } = useTranslation();

  return (
    <ErrorBoundary
      title={t(I18nKey.ErrorTitle)}
      description={t(I18nKey.ErrorDescription)}
      actionLabel={t(I18nKey.ErrorReload)}
      onError={(error, info) =>
        console.error('Unhandled application error.', error, info)
      }
    >
      {/*
       * The kit `InteractiveTooltip` portals its panel into a container with
       * this id (floating-ui resolves it with `document.getElementById`);
       * without it the panel silently renders nothing.
       */}
      <div id="interactive-tooltip-portal" />
      {children}
    </ErrorBoundary>
  );
};
