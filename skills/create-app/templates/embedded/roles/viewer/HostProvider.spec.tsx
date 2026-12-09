import {
  type ChatVisualizerCallbacks,
  VisualizerConnectorEvents,
} from '@epam/ai-dial-visualizer-connector';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { i18n, initializeI18n } from '../../i18n/config';
import en from '../../i18n/en.json';
import { HostProvider, readViewerData, useHost } from '../HostProvider';

const connector = vi.hoisted(() => ({
  callbacks: undefined as ChatVisualizerCallbacks | undefined,
  sendReady: vi.fn(),
  sendReadyToInteract: vi.fn(),
  send: vi.fn(),
  destroy: vi.fn(),
}));

vi.mock('@epam/ai-dial-visualizer-connector', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@epam/ai-dial-visualizer-connector')
  >()),
  ChatVisualizerConnector: vi.fn(function (
    _hosts: string[],
    _appName: string,
    callbacks: ChatVisualizerCallbacks,
  ) {
    connector.callbacks = callbacks;
    return connector;
  }),
}));

vi.mock('../host-config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../host-config')>()),
  isEmbeddedInHost: () => true,
}));

/* Renders what the host delivered and reports conversations, the way a viewer would. */
const Viewer = () => {
  const {
    themeId,
    conversationId,
    reportConversationCreated,
    reportConversationUpdated,
  } = useHost();
  return (
    <>
      <p>{`theme: ${themeId ?? 'none'}`}</p>
      <p>{`conversation: ${conversationId ?? 'none'}`}</p>
      <button type="button" onClick={() => reportConversationCreated('c-1')}>
        Create
      </button>
      <button type="button" onClick={() => reportConversationUpdated('c-1')}>
        Update
      </button>
    </>
  );
};

const sendHostData = (visualizerData: Record<string, unknown>) => {
  act(() => {
    connector.callbacks?.onData?.({
      mimeType: 'application/json',
      visualizerData,
    });
  });
};

describe('HostProvider (Custom Viewer)', () => {
  beforeAll(async () => {
    await initializeI18n();
  });

  beforeEach(() => {
    vi.stubEnv('VITE_DIAL_HOST_ORIGIN', 'https://chat.example.com');
    vi.stubEnv('VITE_DIAL_APP_NAME', 'My Viewer');
    window.history.replaceState({}, '', '/?theme=light&conversationId=c-0');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('announces readiness to the host', () => {
    render(<HostProvider>{null}</HostProvider>);

    expect(connector.sendReady).toHaveBeenCalledOnce();
    expect(connector.sendReadyToInteract).toHaveBeenCalledOnce();
  });

  it('starts from the theme and conversation in the iframe URL', () => {
    render(
      <HostProvider>
        <Viewer />
      </HostProvider>,
    );

    expect(screen.getByText('theme: light')).toBeInTheDocument();
    expect(screen.getByText('conversation: c-0')).toBeInTheDocument();
  });

  it('applies the conversation, theme, and locale the host sends', () => {
    const changeLanguage = vi.spyOn(i18n, 'changeLanguage');
    render(
      <HostProvider>
        <Viewer />
      </HostProvider>,
    );

    sendHostData({
      isPreview: false,
      conversationId: 'c-2',
      layout: { themeId: 'dark', currentLocale: 'ar', dir: 'rtl' },
    });

    expect(screen.getByText('theme: dark')).toBeInTheDocument();
    expect(screen.getByText('conversation: c-2')).toBeInTheDocument();
    expect(changeLanguage).toHaveBeenCalledWith('ar');
  });

  it('keeps the current theme when the host sends none', () => {
    render(
      <HostProvider>
        <Viewer />
      </HostProvider>,
    );

    sendHostData({ isPreview: false, layout: {} });

    expect(screen.getByText('theme: light')).toBeInTheDocument();
    expect(screen.getByText('conversation: none')).toBeInTheDocument();
  });

  it('reports a created conversation with its id', async () => {
    const user = userEvent.setup();
    render(
      <HostProvider>
        <Viewer />
      </HostProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Create' }));

    expect(connector.send).toHaveBeenCalledWith({
      type: VisualizerConnectorEvents.CreatedConversationSuccess,
      payload: { conversation: { id: 'c-1' } },
    });
  });

  it('reports an updated conversation with its id', async () => {
    const user = userEvent.setup();
    render(
      <HostProvider>
        <Viewer />
      </HostProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Update' }));

    expect(connector.send).toHaveBeenCalledWith({
      type: VisualizerConnectorEvents.UpdatedConversationSuccess,
      payload: { conversation: { id: 'c-1' } },
    });
  });

  it('destroys the connector on unmount', () => {
    const { unmount } = render(<HostProvider>{null}</HostProvider>);

    unmount();

    expect(connector.destroy).toHaveBeenCalledOnce();
  });

  it('explains a missing viewer title instead of rendering the app', () => {
    vi.stubEnv('VITE_DIAL_APP_NAME', '');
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

describe('readViewerData', () => {
  it('ignores malformed fields', () => {
    expect(
      readViewerData({
        visualizerData: {
          conversationId: 42,
          layout: { themeId: '', currentLocale: 'de' },
        },
      }),
    ).toEqual({
      conversationId: undefined,
      themeId: undefined,
      currentLocale: 'de',
    });
  });

  it('treats a missing layout as empty', () => {
    expect(readViewerData({ visualizerData: { layout: 'wide' } })).toEqual({
      conversationId: undefined,
      themeId: undefined,
      currentLocale: undefined,
    });
  });
});
