import { StateScreen } from '@epam/ai-dial-ui-kit';
import {
  ChatVisualizerConnector,
  type VisualizerAttachmentData,
  type VisualizerGroupedAttachmentItem,
  type VisualizerGroupedAttachmentsData,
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

import { I18nKey } from '../i18n/i18n-keys';
import { isEmbeddedInHost, parseHostOrigin } from './host-config';

/** Presentation hints DIAL Chat sends with the data. The host already sizes the frame from them. */
export interface VisualizerLayout {
  /** The host's current theme id. Map it onto the app's theme: a visualizer's URL carries no theme. */
  themeId?: string;
  width?: number;
  height?: number;
  mobileHeight?: number;
}

/** The DIAL Chat host, as seen by a visualizer. */
export interface VisualizerHost {
  /** False when the app runs outside DIAL Chat, for local development. */
  isEmbedded: boolean;
  layout: VisualizerLayout;
  /** One attachment, for a visualizer registered by MIME type (`CUSTOM_VISUALIZERS`). */
  data?: VisualizerAttachmentData;
  /** Every attachment it claims, for a visualizer registered per application (`APPLICATION_VISUALIZERS`). */
  attachments?: VisualizerGroupedAttachmentItem[];
  /**
   * Posts a user message to the conversation. The host drops it unless the
   * operator enabled visualizer messages, and while a response streams or the
   * conversation is read-only, so never make feedback depend on it arriving.
   */
  sendMessage: (content: string) => void;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const readNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

/** Extracts the layout DIAL Chat sends, ignoring anything malformed. */
export const readVisualizerLayout = (value: unknown): VisualizerLayout => {
  if (!isRecord(value)) return {};
  return {
    themeId:
      typeof value.themeId === 'string' && value.themeId
        ? value.themeId
        : undefined,
    width: readNumber(value.width),
    height: readNumber(value.height),
    mobileHeight: readNumber(value.mobileHeight),
  };
};

const VisualizerHostContext = createContext<VisualizerHost | null>(null);

interface Props {
  children: ReactNode;
}

export const HostProvider = ({ children }: Props) => {
  const { t } = useTranslation();
  const hostOrigin = parseHostOrigin(import.meta.env.VITE_DIAL_HOST_ORIGIN);
  /* The registry entry's title, verbatim: every message is namespaced with it. */
  const appName = import.meta.env.VITE_DIAL_APP_NAME;
  const isEmbedded = useMemo(() => isEmbeddedInHost(), []);

  const connectorRef = useRef<ChatVisualizerConnector | null>(null);
  const [layout, setLayout] = useState<VisualizerLayout>({});
  const [data, setData] = useState<VisualizerAttachmentData>();
  const [attachments, setAttachments] =
    useState<VisualizerGroupedAttachmentItem[]>();

  useEffect(() => {
    if (!isEmbedded || !hostOrigin || !appName) return;

    const handleData = (nextData: VisualizerAttachmentData): void => {
      setData(nextData);
      setLayout(readVisualizerLayout(nextData.visualizerData.layout));
    };

    const handleGroupedData = (
      nextData: VisualizerGroupedAttachmentsData,
    ): void => {
      setAttachments(nextData.attachments);
      setLayout(readVisualizerLayout(nextData.layout));
    };

    const connector = new ChatVisualizerConnector([hostOrigin], appName, {
      onData: handleData,
      onGroupedData: handleGroupedData,
    });
    connectorRef.current = connector;
    connector.sendReady();
    connector.sendReadyToInteract();

    return () => {
      connector.destroy();
      connectorRef.current = null;
    };
  }, [isEmbedded, hostOrigin, appName]);

  const sendMessage = useCallback((content: string) => {
    /* Fire and forget: the host gives no answer, and it may drop the message. */
    connectorRef.current?.sendMessage(content).catch(() => undefined);
  }, []);

  const host = useMemo<VisualizerHost>(
    () => ({ isEmbedded, layout, data, attachments, sendMessage }),
    [isEmbedded, layout, data, attachments, sendMessage],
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
    <VisualizerHostContext.Provider value={host}>
      {children}
    </VisualizerHostContext.Provider>
  );
};

export const useHost = (): VisualizerHost => {
  const host = useContext(VisualizerHostContext);
  if (!host) throw new Error('useHost must be used inside HostProvider.');
  return host;
};
