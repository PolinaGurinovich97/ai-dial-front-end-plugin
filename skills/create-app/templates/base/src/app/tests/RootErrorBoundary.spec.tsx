import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { initializeI18n } from '../../i18n/config';
import en from '../../i18n/en.json';
import { RootErrorBoundary } from '../RootErrorBoundary';

const Crash = (): never => {
  throw new Error('boom');
};

describe('RootErrorBoundary', () => {
  beforeAll(async () => {
    await initializeI18n();
  });

  it('renders its children next to the tooltip portal container', () => {
    render(
      <RootErrorBoundary>
        <p>content</p>
      </RootErrorBoundary>,
    );

    expect(screen.getByText('content')).toBeInTheDocument();
    expect(document.getElementById('interactive-tooltip-portal')).not.toBeNull();
  });

  it('shows the recovery screen and logs when a child throws', () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <RootErrorBoundary>
        <Crash />
      </RootErrorBoundary>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: en.error.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: en.error.reload }),
    ).toBeInTheDocument();
    expect(logError).toHaveBeenCalled();
  });
});
