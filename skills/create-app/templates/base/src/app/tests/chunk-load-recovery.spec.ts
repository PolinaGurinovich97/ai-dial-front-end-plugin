import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CHUNK_RELOAD_STORAGE_KEY,
  registerChunkLoadRecovery,
} from '../chunk-load-recovery';

describe('registerChunkLoadRecovery', () => {
  const reload = vi.fn();
  let unregister: () => void;

  beforeEach(() => {
    reload.mockClear();
    vi.stubGlobal('location', { ...window.location, reload });
    unregister = registerChunkLoadRecovery();
  });

  afterEach(() => unregister());

  const failChunk = (): Event => {
    const event = new Event('vite:preloadError', { cancelable: true });
    window.dispatchEvent(event);
    return event;
  };

  it('reloads once and swallows the error', () => {
    const event = failChunk();

    expect(reload).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
    expect(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY)).not.toBeNull();
  });

  it('does not reload again within the cooldown', () => {
    failChunk();
    const second = failChunk();

    expect(reload).toHaveBeenCalledTimes(1);
    expect(second.defaultPrevented).toBe(false);
  });

  it('stops listening once unregistered', () => {
    unregister();
    failChunk();

    expect(reload).not.toHaveBeenCalled();
  });
});
