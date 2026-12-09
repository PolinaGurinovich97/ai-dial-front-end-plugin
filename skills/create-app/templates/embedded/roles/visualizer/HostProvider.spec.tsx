import type { ChatVisualizerCallbacks } from '@epam/ai-dial-visualizer-connector';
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

import { initializeI18n } from '../../i18n/config';
import en from '../../i18n/en.json';
import { HostProvider, readVisualizerLayout, useHost } from '../HostProvider';

const connector = vi.hoisted(() => ({
  callbacks: undefined as ChatVisualizerCallbacks | undefined,
  sendReady: vi.fn(),
  sendReadyToInteract: vi.fn(),
  sendMessage: vi.fn(() => Promise.resolve()),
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

/* Renders what the host delivered, the way a visualizer would read it. */
const Visualizer = () => {
  const { layout, data, attachments, sendMessage } = useHost();
  return (
    <>
      <p>{`theme: ${layout.themeId ?? 'none'}`}</p>
      <p>{`height: ${layout.height ?? 'none'}`}</p>
      {data && <p>{`mime: ${data.mimeType}`}</p>}
      {attachments?.map((item) => (
        <p key={item.url}>{item.url}</p>
      ))}
      <button type="button" onClick={() => sendMessage('Show more')}>
        Ask
      </button>
    </>
  );
};

describe('HostProvider (visualizer)', () => {
  beforeAll(async () => {
    await initializeI18n();
  });

  beforeEach(() => {
    vi.stubEnv('VITE_DIAL_HOST_ORIGIN', 'https://chat.example.com');
    vi.stubEnv('VITE_DIAL_APP_NAME', 'plotly');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('announces readiness to the host', () => {
    render(<HostProvider>{null}</HostProvider>);

    expect(connector.sendReady).toHaveBeenCalledOnce();
    expect(connector.sendReadyToInteract).toHaveBeenCalledOnce();
  });

  it('exposes one attachment and its layout', () => {
    render(
      <HostProvider>
        <Visualizer />
      </HostProvider>,
    );

    act(() => {
      connector.callbacks?.onData?.({
        mimeType: 'application/vnd.plotly.v1+json',
        visualizerData: { layout: { themeId: 'dark', height: 400 } },
      });
    });

    expect(screen.getByText('theme: dark')).toBeInTheDocument();
    expect(screen.getByText('height: 400')).toBeInTheDocument();
    expect(
      screen.getByText('mime: application/vnd.plotly.v1+json'),
    ).toBeInTheDocument();
  });

  it('exposes grouped attachments', () => {
    render(
      <HostProvider>
        <Visualizer />
      </HostProvider>,
    );

    act(() => {
      connector.callbacks?.onGroupedData?.({
        attachments: [
          {
            mimeType: 'text/csv',
            url: 'https://chat.example.com/files/a.csv',
            visualizerData: {},
          },
        ],
        layout: { themeId: 'light' },
      });
    });

    expect(screen.getByText('theme: light')).toBeInTheDocument();
    expect(
      screen.getByText('https://chat.example.com/files/a.csv'),
    ).toBeInTheDocument();
  });

  it('forwards a message to the host', async () => {
    const user = userEvent.setup();
    render(
      <HostProvider>
        <Visualizer />
      </HostProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Ask' }));

    expect(connector.sendMessage).toHaveBeenCalledWith('Show more');
  });

  it('destroys the connector on unmount', () => {
    const { unmount } = render(<HostProvider>{null}</HostProvider>);

    unmount();

    expect(connector.destroy).toHaveBeenCalledOnce();
  });

  it('explains a missing visualizer name instead of rendering the app', () => {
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

describe('readVisualizerLayout', () => {
  it('ignores malformed values', () => {
    expect(
      readVisualizerLayout({ themeId: 7, height: 'tall', width: 320 }),
    ).toEqual({
      themeId: undefined,
      width: 320,
      height: undefined,
      mobileHeight: undefined,
    });
  });
});
