import { useEffect } from 'react';

import { useDialTheme } from '../theme/DialThemeProvider';
import { useHost } from './HostProvider';

/**
 * Paints the theme DIAL Chat sends in the layout. A visualizer's URL carries
 * no ?theme=, so this is the only way it learns the host theme. Render it
 * inside HostProvider.
 */
export const HostThemeSync = () => {
  const {
    layout: { themeId },
  } = useHost();
  const { setMode } = useDialTheme();

  useEffect(() => {
    if (themeId) setMode(themeId);
  }, [themeId, setMode]);

  return null;
};
