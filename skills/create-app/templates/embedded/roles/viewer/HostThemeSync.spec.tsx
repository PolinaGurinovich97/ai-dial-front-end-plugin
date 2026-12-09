import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useDialTheme } from '../../theme/DialThemeProvider';
import { readHostQuery } from '../host-config';
import { useHost } from '../HostProvider';
import { HostThemeSync } from '../HostThemeSync';

vi.mock('../HostProvider', () => ({ useHost: vi.fn() }));
vi.mock('../../theme/DialThemeProvider', () => ({ useDialTheme: vi.fn() }));

const setMode = vi.fn();

const mockHostTheme = (themeId: string | undefined): void => {
  vi.mocked(useHost).mockReturnValue({
    query: readHostQuery(''),
    isEmbedded: true,
    themeId,
    reportConversationCreated: vi.fn(),
    reportConversationUpdated: vi.fn(),
  });
};

describe('HostThemeSync', () => {
  beforeEach(() => {
    setMode.mockClear();
    vi.mocked(useDialTheme).mockReturnValue({
      setMode,
    } as unknown as ReturnType<typeof useDialTheme>);
  });

  it('applies the theme the host sends', () => {
    mockHostTheme('dark');

    render(<HostThemeSync />);

    expect(setMode).toHaveBeenCalledWith('dark');
  });

  it('follows a later theme change', () => {
    mockHostTheme('dark');
    const { rerender } = render(<HostThemeSync />);

    mockHostTheme('light');
    rerender(<HostThemeSync />);

    expect(setMode).toHaveBeenLastCalledWith('light');
  });

  it('keeps the current theme while the host has sent none', () => {
    mockHostTheme(undefined);

    render(<HostThemeSync />);

    expect(setMode).not.toHaveBeenCalled();
  });
});
