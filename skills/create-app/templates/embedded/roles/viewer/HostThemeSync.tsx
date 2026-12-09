import { useEffect } from 'react';

import { useDialTheme } from '../theme/DialThemeProvider';
import { useHost } from './HostProvider';

/**
 * Paints the theme DIAL Chat sends with its data. DialThemeProvider already
 * applies the iframe's ?theme= on load; this keeps the app in step with the
 * host's data as well. Render it inside HostProvider.
 */
export const HostThemeSync = () => {
  const { themeId } = useHost();
  const { setMode } = useDialTheme();

  useEffect(() => {
    if (themeId) setMode(themeId);
  }, [themeId, setMode]);

  return null;
};
