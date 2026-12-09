export const CHUNK_RELOAD_STORAGE_KEY = 'app.chunkReload.lastAttempt';

/*
 * A reload that still cannot load the chunk (server down, asset genuinely
 * missing) must surface the error rather than reload forever.
 */
const CHUNK_RELOAD_COOLDOWN_MS = 10_000;

const readLastAttempt = (): number => {
  try {
    return Number(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY)) || 0;
  } catch {
    return 0;
  }
};

const rememberAttempt = (now: number): boolean => {
  try {
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
    return true;
  } catch {
    // Without storage there is no loop guard, so let the error surface instead.
    return false;
  }
};

/*
 * A tab opened before a redeploy still references the old content-hashed chunk
 * names; the server no longer has them, so the next lazy import fails. Browsers
 * cache a failed module import for the document's lifetime, so only a reload,
 * which fetches the current index.html, recovers. Vite dispatches
 * `vite:preloadError` for every failed dynamic import it wraps.
 */
export const handleChunkLoadError = (event?: Event): void => {
  const now = Date.now();
  if (now - readLastAttempt() < CHUNK_RELOAD_COOLDOWN_MS) return;
  if (!rememberAttempt(now)) return;
  // Stops Vite from also throwing the error: the page is about to reload.
  event?.preventDefault();
  window.location.reload();
};

export const registerChunkLoadRecovery = (): (() => void) => {
  window.addEventListener('vite:preloadError', handleChunkLoadError);
  return () =>
    window.removeEventListener('vite:preloadError', handleChunkLoadError);
};
