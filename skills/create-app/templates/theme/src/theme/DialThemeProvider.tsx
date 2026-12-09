import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import bundledThemes from './dial-themes.json';
import {
  applyTheme,
  cacheThemeColors,
  DARK_SCHEME_QUERY,
  DEFAULT_THEME_ID,
  type DialTheme,
  type DialThemesConfig,
  findTheme,
  prefersDarkScheme,
  readQueryMode,
  readStoredMode,
  resolveThemeId,
  storeMode,
  ThemeMode,
} from './theme-config';

export interface DialThemeContextValue {
  /** What the user chose: light, dark, system, or a custom theme id. */
  mode: string;
  /** The theme painted now, with system resolved and unknown ids replaced by the default. */
  themeId: string;
  /** The themes the configuration defines, for a theme picker. */
  themes: DialTheme[];
  /** Switches the theme and remembers the choice. */
  setMode: (mode: string) => void;
}

const DialThemeContext = createContext<DialThemeContextValue | null>(null);

const BUNDLED_CONFIG = bundledThemes as DialThemesConfig;

interface Props {
  children: ReactNode;
  /** Theme configuration; defaults to the bundled copy of epam/ai-dial-chat-themes. */
  config?: DialThemesConfig;
  /** The mode when neither `?theme=` nor a stored choice names one. */
  defaultMode?: string;
}

export const DialThemeProvider = ({
  children,
  config = BUNDLED_CONFIG,
  defaultMode = ThemeMode.Light,
}: Props) => {
  const [mode, setModeState] = useState(
    () => readQueryMode() ?? readStoredMode() ?? defaultMode,
  );
  const [isDarkPreferred, setIsDarkPreferred] = useState(prefersDarkScheme);
  const writtenRef = useRef<string[]>([]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(DARK_SCHEME_QUERY);
    const handleChange = () => setIsDarkPreferred(media.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  const theme = findTheme(config, resolveThemeId(mode, isDarkPreferred));
  const themeId = theme?.id ?? DEFAULT_THEME_ID;

  /* Before paint, so the first frame already has the theme. */
  useLayoutEffect(() => {
    if (!theme) return;
    writtenRef.current = applyTheme(
      document.documentElement,
      theme,
      writtenRef.current,
    );
  }, [theme]);

  useEffect(() => {
    cacheThemeColors(config);
  }, [config]);

  const setMode = useCallback((nextMode: string) => {
    setModeState(nextMode);
    storeMode(nextMode);
  }, []);

  const value = useMemo(
    () => ({ mode, themeId, themes: config.themes, setMode }),
    [mode, themeId, config.themes, setMode],
  );

  return (
    <DialThemeContext.Provider value={value}>
      {children}
    </DialThemeContext.Provider>
  );
};

export const useDialTheme = (): DialThemeContextValue => {
  const value = useContext(DialThemeContext);
  if (!value) {
    throw new Error('useDialTheme must be used inside DialThemeProvider.');
  }
  return value;
};
