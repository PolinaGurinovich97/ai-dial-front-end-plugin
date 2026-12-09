import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  THEME_COLORS_STORAGE_KEY,
  THEME_MODE_STORAGE_KEY,
  THEME_PRELOAD_ATTRIBUTE,
} from '../theme-config';

/*
 * public/theme-init.js is a classic script; run its source as the page would.
 * Vitest runs from the project root, and import.meta.url is not a file URL in jsdom.
 */
const source = readFileSync('public/theme-init.js', 'utf8');
const runThemeInit = () => new Function(source)();

const root = document.documentElement;

const cacheColors = () =>
  window.localStorage.setItem(
    THEME_COLORS_STORAGE_KEY,
    JSON.stringify({
      light: { 'bg-layer-base': '#f5f7fa' },
      dark: { 'bg-layer-base': '#10151e', 'shadow-md': 'none' },
    }),
  );

describe('theme-init.js', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    root.removeAttribute('style');
    root.removeAttribute('data-theme');
    root.removeAttribute(THEME_PRELOAD_ATTRIBUTE);
  });

  it('paints the stored theme from the cache and lists what it wrote', () => {
    cacheColors();
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, 'dark');

    runThemeInit();

    expect(root.dataset.theme).toBe('dark');
    expect(root.style.getPropertyValue('--bg-layer-base')).toBe('#10151e');
    expect(root.getAttribute(THEME_PRELOAD_ATTRIBUTE)).toBe(
      '--bg-layer-base --shadow-md',
    );
  });

  it('lets ?theme= override the stored choice', () => {
    cacheColors();
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, 'dark');
    window.history.replaceState({}, '', '/?theme=light');

    runThemeInit();

    expect(root.dataset.theme).toBe('light');
    expect(root.style.getPropertyValue('--bg-layer-base')).toBe('#f5f7fa');
  });

  it('keeps the kit palette on the first load, before anything is cached', () => {
    runThemeInit();

    expect(root.dataset.theme).toBe('light');
    expect(root.style.getPropertyValue('--bg-layer-base')).toBe('');
    expect(root.hasAttribute(THEME_PRELOAD_ATTRIBUTE)).toBe(false);
  });
});
