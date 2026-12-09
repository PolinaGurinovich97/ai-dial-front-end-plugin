/*
 * DIAL light, dark, and system themes, applied the way DIAL Chat applies them:
 * every colour token of a theme is written to <html> as a CSS custom property
 * (`--bg-layer-base`, `--text-primary`, …). The kit's styles and the Tailwind
 * theme read those properties, so components never branch on the theme.
 *
 * Theme data: dial-themes.json, copied from epam/ai-dial-chat-themes
 * static/config.json at development __THEMES_REVISION__. Replace it with a
 * newer copy of that file; do not edit it by hand.
 *
 * public/theme-init.js repeats the query parameter, storage keys, and preload
 * attribute below in plain JavaScript. Keep them equal.
 */

export enum ThemeMode {
  Light = 'light',
  Dark = 'dark',
  System = 'system',
}

export interface DialTheme {
  id: string;
  displayName?: string;
  colors: Record<string, string | undefined>;
}

export interface DialThemesConfig {
  themes: DialTheme[];
}

export const DEFAULT_THEME_ID: string = ThemeMode.Light;
export const THEME_QUERY_PARAMETER = 'theme';
export const THEME_MODE_STORAGE_KEY = 'theme';
export const THEME_COLORS_STORAGE_KEY = 'themeColors';
export const THEME_PRELOAD_ATTRIBUTE = 'data-theme-preload';
export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

export const prefersDarkScheme = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia(DARK_SCHEME_QUERY).matches;

/* A mode is light, dark, system, or the id of a custom theme a deployment adds. */
export const resolveThemeId = (
  mode: string,
  isDarkPreferred: boolean,
): string => {
  if (mode !== ThemeMode.System) return mode;
  return isDarkPreferred ? ThemeMode.Dark : ThemeMode.Light;
};

/* An id the configuration does not define falls back to the default theme. */
export const findTheme = (
  config: DialThemesConfig,
  themeId: string,
): DialTheme | undefined =>
  config.themes.find(({ id }) => id === themeId) ??
  config.themes.find(({ id }) => id === DEFAULT_THEME_ID) ??
  config.themes[0];

/* `?theme=dark` previews a theme for one page load; DIAL Chat sends it to editors and viewers. */
export const readQueryMode = (): string | undefined =>
  new URLSearchParams(window.location.search).get(THEME_QUERY_PARAMETER) ||
  undefined;

export const readStoredMode = (): string | undefined => {
  try {
    return window.localStorage.getItem(THEME_MODE_STORAGE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
};

export const storeMode = (mode: string): void => {
  try {
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, mode);
  } catch {
    /* Blocked storage only forgets the choice on the next load. */
  }
};

/* Caches every theme's colours so theme-init.js can paint the next load before React runs. */
export const cacheThemeColors = (config: DialThemesConfig): void => {
  try {
    const colorsById = Object.fromEntries(
      config.themes.map(({ id, colors }) => [id, colors]),
    );
    window.localStorage.setItem(
      THEME_COLORS_STORAGE_KEY,
      JSON.stringify(colorsById),
    );
  } catch {
    /* Blocked storage only costs the next load its early paint. */
  }
};

/*
 * Writes the theme's colours to `root` and removes the properties that the
 * previous call, or theme-init.js, wrote and this theme does not define.
 * Returns the properties written; pass them back as `previous` next time.
 */
export const applyTheme = (
  root: HTMLElement,
  theme: DialTheme,
  previous: readonly string[],
): string[] => {
  const written = new Set<string>();
  for (const [token, value] of Object.entries(theme.colors)) {
    if (typeof value !== 'string') continue;
    root.style.setProperty(`--${token}`, value);
    written.add(`--${token}`);
  }

  const preloaded =
    root.getAttribute(THEME_PRELOAD_ATTRIBUTE)?.split(' ') ?? [];
  for (const property of [...previous, ...preloaded]) {
    if (property && !written.has(property)) root.style.removeProperty(property);
  }
  root.removeAttribute(THEME_PRELOAD_ATTRIBUTE);

  root.dataset.theme = theme.id;
  root.style.colorScheme = theme.id === ThemeMode.Dark ? 'dark' : 'light';
  return [...written];
};
