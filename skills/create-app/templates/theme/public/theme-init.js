/*
 * Paints the last DIAL theme before the app bundle runs, so a reload does not
 * flash the light palette first. index.html loads it in <head>:
 *
 *   <script src="/theme-init.js"></script>
 *
 * It is a classic script and cannot import, so the query parameter, storage
 * keys, and preload attribute are repeated from src/theme/theme-config.ts.
 * Keep them equal.
 */
(() => {
  try {
    const root = document.documentElement;
    const mode =
      new URLSearchParams(window.location.search).get('theme') ||
      window.localStorage.getItem('theme') ||
      'light';
    const prefersDark =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    const darkOrLight = prefersDark ? 'dark' : 'light';
    const requestedId = mode === 'system' ? darkOrLight : mode;

    const cache = JSON.parse(
      window.localStorage.getItem('themeColors') || '{}',
    );
    const themeId = cache[requestedId] ? requestedId : 'light';
    const colors = cache[themeId];

    root.dataset.theme = themeId;
    root.style.colorScheme = themeId === 'dark' ? 'dark' : 'light';
    if (!colors || typeof colors !== 'object') return;

    const written = [];
    for (const [token, value] of Object.entries(colors)) {
      if (typeof value !== 'string') continue;
      root.style.setProperty(`--${token}`, value);
      written.push(`--${token}`);
    }
    if (written.length > 0) {
      root.setAttribute('data-theme-preload', written.join(' '));
    }
  } catch {
    /* Blocked storage or a damaged cache: keep the kit's default palette. */
  }
})();
