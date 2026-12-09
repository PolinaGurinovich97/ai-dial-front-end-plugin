import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DialThemeProvider, useDialTheme } from '../DialThemeProvider';
import {
  type DialThemesConfig,
  THEME_COLORS_STORAGE_KEY,
  THEME_MODE_STORAGE_KEY,
  THEME_PRELOAD_ATTRIBUTE,
  ThemeMode,
} from '../theme-config';

const config: DialThemesConfig = {
  themes: [
    {
      id: 'light',
      colors: { 'bg-layer-base': '#f5f7fa', 'text-primary': '#1b212d' },
    },
    {
      id: 'dark',
      colors: {
        'bg-layer-base': '#10151e',
        'text-primary': '#fcfcfc',
        'shadow-md': 'none',
      },
    },
  ],
};

const root = document.documentElement;
const token = (name: string) => root.style.getPropertyValue(`--${name}`);

const ThemeProbe = () => {
  const { mode, themeId, setMode } = useDialTheme();
  return (
    <>
      <p>{`mode: ${mode}`}</p>
      <p>{`theme: ${themeId}`}</p>
      <button type="button" onClick={() => setMode(ThemeMode.Light)}>
        Light
      </button>
      <button type="button" onClick={() => setMode(ThemeMode.Dark)}>
        Dark
      </button>
      <button type="button" onClick={() => setMode(ThemeMode.System)}>
        System
      </button>
    </>
  );
};

const renderProvider = () =>
  render(
    <DialThemeProvider config={config}>
      <ThemeProbe />
    </DialThemeProvider>,
  );

/* A controllable prefers-color-scheme media query. */
const stubColorScheme = (isDark: boolean) => {
  const listeners = new Set<() => void>();
  const media = {
    matches: isDark,
    addEventListener: (_type: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) =>
      listeners.delete(listener),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => media),
  );
  return (nextIsDark: boolean) => {
    media.matches = nextIsDark;
    listeners.forEach((listener) => listener());
  };
};

describe('DialThemeProvider', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    root.removeAttribute('style');
    root.removeAttribute('data-theme');
    root.removeAttribute(THEME_PRELOAD_ATTRIBUTE);
  });

  it('starts in the light theme and writes its tokens to the document', () => {
    renderProvider();

    expect(screen.getByText('theme: light')).toBeInTheDocument();
    expect(token('bg-layer-base')).toBe('#f5f7fa');
    expect(root.dataset.theme).toBe('light');
    expect(root.style.colorScheme).toBe('light');
  });

  it('switches the theme, remembers the choice, and drops tokens the new theme lacks', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, ThemeMode.Dark);
    renderProvider();

    expect(token('bg-layer-base')).toBe('#10151e');
    expect(token('shadow-md')).toBe('none');

    await user.click(screen.getByRole('button', { name: 'Light' }));

    expect(screen.getByText('theme: light')).toBeInTheDocument();
    expect(token('bg-layer-base')).toBe('#f5f7fa');
    expect(token('shadow-md')).toBe('');
    expect(window.localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('light');
  });

  it('applies ?theme= for the page load without storing it', () => {
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, ThemeMode.Light);
    window.history.replaceState({}, '', '/?theme=dark');
    renderProvider();

    expect(screen.getByText('theme: dark')).toBeInTheDocument();
    expect(window.localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('light');
  });

  it('falls back to the light theme for an id the configuration does not define', () => {
    window.history.replaceState({}, '', '/?theme=high-contrast');
    renderProvider();

    expect(screen.getByText('mode: high-contrast')).toBeInTheDocument();
    expect(screen.getByText('theme: light')).toBeInTheDocument();
    expect(token('bg-layer-base')).toBe('#f5f7fa');
  });

  it('follows the operating system in system mode', async () => {
    const user = userEvent.setup();
    const setOsDark = stubColorScheme(true);
    renderProvider();

    await user.click(screen.getByRole('button', { name: 'System' }));
    expect(screen.getByText('theme: dark')).toBeInTheDocument();

    act(() => setOsDark(false));
    expect(screen.getByText('theme: light')).toBeInTheDocument();
    expect(token('bg-layer-base')).toBe('#f5f7fa');
  });

  it('caches every theme for the preload script and replaces what it painted', () => {
    root.style.setProperty('--bg-layer-base', '#10151e');
    root.style.setProperty('--shadow-md', 'none');
    root.setAttribute(THEME_PRELOAD_ATTRIBUTE, '--bg-layer-base --shadow-md');
    renderProvider();

    expect(token('bg-layer-base')).toBe('#f5f7fa');
    expect(token('shadow-md')).toBe('');
    expect(root.hasAttribute(THEME_PRELOAD_ATTRIBUTE)).toBe(false);
    expect(
      JSON.parse(window.localStorage.getItem(THEME_COLORS_STORAGE_KEY) ?? ''),
    ).toEqual({
      light: config.themes[0].colors,
      dark: config.themes[1].colors,
    });
  });

  it('throws when useDialTheme is used outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => render(<ThemeProbe />)).toThrow(/DialThemeProvider/);
  });
});
