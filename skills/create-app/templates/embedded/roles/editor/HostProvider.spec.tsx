import { AppsEditorMessages } from '@epam/ai-dial-visualizer-connector';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { initializeI18n } from '../../i18n/config';
import en from '../../i18n/en.json';
import { HostProvider, type SaveHandler, useHost } from '../HostProvider';

const client = vi.hoisted(() => ({
  onMessage: undefined as ((message: unknown) => void) | undefined,
  sendReadyToInteract: vi.fn(),
  sendReadyToSave: vi.fn(),
  sendLoggedOut: vi.fn(),
  sendValidityState: vi.fn(),
  sendDirtyState: vi.fn(),
  sendSaveSuccess: vi.fn(),
  sendSaveError: vi.fn(),
  sendUpdatedApplication: vi.fn(),
  destroy: vi.fn(),
}));

vi.mock('@epam/ai-dial-visualizer-connector', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@epam/ai-dial-visualizer-connector')
  >()),
  AppsEditorClient: vi.fn(function (options: {
    onMessage?: (message: unknown) => void;
  }) {
    client.onMessage = options.onMessage;
    return client;
  }),
}));

vi.mock('../host-config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../host-config')>()),
  isEmbeddedInHost: () => true,
}));

const ReadyEditor = () => {
  const { reportValidity, reportReadyToSave } = useHost();
  useEffect(() => {
    reportValidity(true);
    reportReadyToSave();
  }, [reportValidity, reportReadyToSave]);
  return null;
};

const SavingEditor = ({ onSave }: { onSave: SaveHandler }) => {
  const { registerSaveHandler } = useHost();
  useEffect(() => registerSaveHandler(onSave), [registerSaveHandler, onSave]);
  return null;
};

/* Changes the application outside a host-requested save, like an editor's own Apply action. */
const UpdatingEditor = () => {
  const { reportApplicationUpdated } = useHost();
  return (
    <button type="button" onClick={reportApplicationUpdated}>
      Apply
    </button>
  );
};

describe('HostProvider (application editor)', () => {
  beforeAll(async () => {
    await initializeI18n();
  });

  beforeEach(() => {
    vi.stubEnv('VITE_DIAL_HOST_ORIGIN', 'https://chat.example.com');
    window.history.replaceState({}, '', '/?applicationName=My%20App');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('announces readiness and replays state reported before the client existed', () => {
    render(
      <HostProvider>
        <ReadyEditor />
      </HostProvider>,
    );

    expect(client.sendReadyToInteract).toHaveBeenCalledOnce();
    expect(client.sendValidityState).toHaveBeenCalledWith(true);
    expect(client.sendReadyToSave).toHaveBeenCalledOnce();
  });

  it('saves on TRIGGER_SAVE and reports the result', async () => {
    const onSave = vi.fn<SaveHandler>().mockResolvedValue(true);
    render(
      <HostProvider>
        <SavingEditor onSave={onSave} />
      </HostProvider>,
    );

    client.onMessage?.({
      type: AppsEditorMessages.TriggerSave,
      general: { name: 'App' },
    });

    await vi.waitFor(() =>
      expect(client.sendSaveSuccess).toHaveBeenCalledWith(true),
    );
    expect(onSave).toHaveBeenCalledWith({ name: 'App' });
  });

  it('saves without General data when the host previews', async () => {
    const onSave = vi.fn<SaveHandler>().mockResolvedValue(false);
    render(
      <HostProvider>
        <SavingEditor onSave={onSave} />
      </HostProvider>,
    );

    client.onMessage?.({ type: AppsEditorMessages.TriggerSave });

    await vi.waitFor(() =>
      expect(client.sendSaveSuccess).toHaveBeenCalledWith(false),
    );
    expect(onSave).toHaveBeenCalledWith(undefined);
  });

  it('tells the host about an application the editor updated by itself', async () => {
    const user = userEvent.setup();
    render(
      <HostProvider>
        <UpdatingEditor />
      </HostProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Apply' }));

    expect(client.sendUpdatedApplication).toHaveBeenCalledOnce();
  });

  it('reports a failed save with its message', async () => {
    const onSave = vi
      .fn<SaveHandler>()
      .mockRejectedValue(new Error('The name is taken.'));
    render(
      <HostProvider>
        <SavingEditor onSave={onSave} />
      </HostProvider>,
    );

    client.onMessage?.({ type: AppsEditorMessages.TriggerSave });

    await vi.waitFor(() =>
      expect(client.sendSaveError).toHaveBeenCalledWith('The name is taken.'),
    );
  });

  it('destroys the client on unmount', () => {
    const { unmount } = render(<HostProvider>{null}</HostProvider>);

    unmount();

    expect(client.destroy).toHaveBeenCalledOnce();
  });

  it('explains a missing host origin instead of rendering the app', () => {
    vi.stubEnv('VITE_DIAL_HOST_ORIGIN', '');
    render(
      <HostProvider>
        <p>App</p>
      </HostProvider>,
    );

    expect(
      screen.getByRole('heading', { name: en.host.misconfiguredTitle }),
    ).toBeInTheDocument();
    expect(screen.queryByText('App')).not.toBeInTheDocument();
  });
});
