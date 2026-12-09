import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';

import { initializeI18n } from '../../i18n/config';
import en from '../../i18n/en.json';
import { App } from '../App';

describe('App', () => {
  beforeAll(async () => {
    await initializeI18n();
  });

  it('shows the greeting after the user presses the action', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: en.app.name }),
    ).toBeInTheDocument();
    expect(screen.queryByText(en.home.greeting)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: en.home.greet }));

    expect(screen.getByText(en.home.greeting)).toBeInTheDocument();
  });
});
