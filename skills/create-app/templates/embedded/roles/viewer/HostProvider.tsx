import { StateScreen } from '@epam/ai-dial-ui-kit';
import {
  ChatVisualizerConnector,
  type VisualizerAttachmentData,
  VisualizerConnectorEvents,
} from '@epam/ai-dial-visualizer-connector';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { i18n } from '../i18n/config';
import { I18nKey } from '../i18n/i18n-keys';
import {
  type HostQuery,
  isEmbeddedInHost,
  parseHostOrigin,
  readHostQuery,
} from './host-config';

/** The DIAL Chat host, as seen by a Custom Viewer. */
export interface ViewerHost {
  /** Values DIAL Chat passed in the iframe URL. */
  query: HostQuery;
  /** False when the app runs outside DIAL Chat, for local development. */
  isEmbedded: boolean;
  /** The host's current theme id. Map it onto the app's theme. */
  themeId?: string;
  /** The open conversation; absent until the viewer creates one. */
  conversationId?: string;
  /** Tell DIAL Chat about a conversation the viewer created through the DIAL API. */
  reportConversationCreated: (conversationId: string) => void;
  /** Tell DIAL Chat about a conversation the viewer changed through the DIAL API. */
  reportConversationUpdated: (conversationId: string) => void;
}

interface ViewerData {
  conversationId?: string;
  themeId?: string;
  currentLocale?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const readString = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined;

/** Extracts the fields DIAL Chat sends to a Custom Viewer, ignoring anything malformed. */
export const readViewerData = ({
  visualizerData,
}: VisualizerAttachmentData): ViewerData => {
  const layout = isRecord(visualizerData.layout) ? visualizerData.layout : {};
  return {
    conversationId: readString(visualizerData.conversationId),
    themeId: readString(layout.themeId),
    currentLocale: readString(layout.currentLocale),
  };
};

const ViewerHostContext = createContext<ViewerHost | null>(null);

interface Props {
  children: ReactNode;
}

export const HostProvider = ({ children }: Props) => {
  const { t } = useTranslation();
  const query = useMemo(() => readHostQuery(window.location.search), []);
  const hostOrigin = parseHostOrigin(import.meta.env.VITE_DIAL_HOST_ORIGIN);
  /* The viewer title, verbatim: every message is namespaced with it. */
  const appName = import.meta.env.VITE_DIAL_APP_NAME;
  const isEmbedded = useMemo(() => isEmbeddedInHost(), []);

  const connectorRef = useRef<ChatVisualizerConnector | null>(null);
  const [themeId, setThemeId] = useState(query.themeId);
  const [conversationId, setConversationId] = useState(query.conversationId);

  useEffect(() => {
    if (!isEmbedded || !hostOrigin || !appName) return;

    const handleData = (data: VisualizerAttachmentData): void => {
      const viewerData = readViewerData(data);
      setConversationId(viewerData.conversationId);
      setThemeId((current) => viewerData.themeId ?? current);
      if (viewerData.currentLocale) {
        /* i18n resolves an unsupported locale to the fallback and keeps lang/dir in sync. */
        i18n.changeLanguage(viewerData.currentLocale).catch(() => undefined);
      }
    };

    const connector = new ChatVisualizerConnector([hostOrigin], appName, {
      onData: handleData,
    });
    connectorRef.current = connector;
    connector.sendReady();
    connector.sendReadyToInteract();

    return () => {
      connector.destroy();
      connectorRef.current = null;
    };
  }, [isEmbedded, hostOrigin, appName]);

  const reportConversationCreated = useCallback((id: string) => {
    connectorRef.current?.send({
      type: VisualizerConnectorEvents.CreatedConversationSuccess,
      payload: { conversation: { id } },
    });
  }, []);

  const reportConversationUpdated = useCallback((id: string) => {
    connectorRef.current?.send({
      type: VisualizerConnectorEvents.UpdatedConversationSuccess,
      payload: { conversation: { id } },
    });
  }, []);

  const host = useMemo<ViewerHost>(
    () => ({
      query,
      isEmbedded,
      themeId,
      conversationId,
      reportConversationCreated,
      reportConversationUpdated,
    }),
    [
      query,
      isEmbedded,
      themeId,
      conversationId,
      reportConversationCreated,
      reportConversationUpdated,
    ],
  );

  if (isEmbedded && (!hostOrigin || !appName)) {
    return (
      <StateScreen
        title={t(I18nKey.HostMisconfiguredTitle)}
        description={t(I18nKey.HostMisconfiguredDescription)}
      />
    );
  }

  return (
    <ViewerHostContext.Provider value={host}>
      {children}
    </ViewerHostContext.Provider>
  );
};

export const useHost = (): ViewerHost => {
  const host = useContext(ViewerHostContext);
  if (!host) throw new Error('useHost must be used inside HostProvider.');
  return host;
};
