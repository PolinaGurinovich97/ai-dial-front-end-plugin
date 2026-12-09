import { StateScreen } from '@epam/ai-dial-ui-kit';
import {
  AppsEditorClient,
  type AppsEditorHostMessage,
  AppsEditorMessages,
} from '@epam/ai-dial-visualizer-connector';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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

/**
 * Saves the application and resolves whether anything changed. `general` is
 * the host's General step (validate it against your own schema); it is
 * `undefined` when the host's Preview asks for a save of the editor's own data.
 */
export type SaveHandler = (general: unknown) => Promise<boolean>;

/** The DIAL Chat application-editor host, as seen by a Quick App or other editor. */
export interface EditorHost {
  /** Values DIAL Chat passed in the iframe URL. */
  query: HostQuery;
  /** False when the app runs outside DIAL Chat, for local development. */
  isEmbedded: boolean;
  /** Registers the function the host's TRIGGER_SAVE runs; returns a function that unregisters it. */
  registerSaveHandler: (handler: SaveHandler) => () => void;
  /** Call after the application model has loaded and saving is safe. Repeat after a new sign-in. */
  reportReadyToSave: () => void;
  /** Call when the session resolves signed out. */
  reportLoggedOut: () => void;
  /** Call whenever form validity changes; the host keeps Save disabled while invalid. */
  reportValidity: (isValid: boolean) => void;
  /** Call whenever unsaved changes appear or disappear. */
  reportDirty: (isDirty: boolean) => void;
  /** Call after the editor changed the application by itself, outside a save the host asked for; the host reloads it. */
  reportApplicationUpdated: () => void;
}

enum SessionState {
  ReadyToSave = 'readyToSave',
  LoggedOut = 'loggedOut',
}

/* What the app has reported so far, replayed when a client is created after the report. */
interface ReportedState {
  session?: SessionState;
  isValid?: boolean;
  isDirty?: boolean;
}

const EditorHostContext = createContext<EditorHost | null>(null);

const replayReportedState = (
  client: AppsEditorClient,
  state: ReportedState,
): void => {
  if (state.isValid !== undefined) client.sendValidityState(state.isValid);
  if (state.isDirty !== undefined) client.sendDirtyState(state.isDirty);
  if (state.session === SessionState.ReadyToSave) client.sendReadyToSave();
  if (state.session === SessionState.LoggedOut) client.sendLoggedOut();
};

interface Props {
  children: ReactNode;
}

export const HostProvider = ({ children }: Props) => {
  const { t } = useTranslation();
  const query = useMemo(() => readHostQuery(window.location.search), []);
  const hostOrigin = parseHostOrigin(import.meta.env.VITE_DIAL_HOST_ORIGIN);
  const isEmbedded = useMemo(() => isEmbeddedInHost(), []);
  const { applicationName } = query;

  const clientRef = useRef<AppsEditorClient | null>(null);
  const reportedStateRef = useRef<ReportedState>({});
  const saveHandlerRef = useRef<SaveHandler | null>(null);

  useEffect(() => {
    if (!isEmbedded || !hostOrigin || !applicationName) return;

    const handleHostMessage = async (
      client: AppsEditorClient,
      message: AppsEditorHostMessage,
    ): Promise<void> => {
      if (message.type !== AppsEditorMessages.TriggerSave) return;

      try {
        const saveHandler = saveHandlerRef.current;
        if (!saveHandler) throw new Error(i18n.t(I18nKey.HostSaveFailed));
        client.sendSaveSuccess(await saveHandler(message.general));
      } catch (error) {
        client.sendSaveError(
          error instanceof Error && error.message
            ? error.message
            : i18n.t(I18nKey.HostSaveFailed),
        );
      }
    };

    const client: AppsEditorClient = new AppsEditorClient({
      hostOrigin,
      applicationName,
      onMessage: (message) => {
        void handleHostMessage(client, message);
      },
    });
    clientRef.current = client;
    client.sendReadyToInteract();
    replayReportedState(client, reportedStateRef.current);

    return () => {
      client.destroy();
      clientRef.current = null;
    };
  }, [isEmbedded, hostOrigin, applicationName]);

  const registerSaveHandler = useCallback((handler: SaveHandler) => {
    saveHandlerRef.current = handler;
    return () => {
      if (saveHandlerRef.current === handler) saveHandlerRef.current = null;
    };
  }, []);

  const reportReadyToSave = useCallback(() => {
    reportedStateRef.current.session = SessionState.ReadyToSave;
    clientRef.current?.sendReadyToSave();
  }, []);

  const reportLoggedOut = useCallback(() => {
    reportedStateRef.current.session = SessionState.LoggedOut;
    clientRef.current?.sendLoggedOut();
  }, []);

  const reportValidity = useCallback((isValid: boolean) => {
    reportedStateRef.current.isValid = isValid;
    clientRef.current?.sendValidityState(isValid);
  }, []);

  const reportDirty = useCallback((isDirty: boolean) => {
    reportedStateRef.current.isDirty = isDirty;
    clientRef.current?.sendDirtyState(isDirty);
  }, []);

  const reportApplicationUpdated = useCallback(() => {
    clientRef.current?.sendUpdatedApplication();
  }, []);

  const host = useMemo<EditorHost>(
    () => ({
      query,
      isEmbedded,
      registerSaveHandler,
      reportReadyToSave,
      reportLoggedOut,
      reportValidity,
      reportDirty,
      reportApplicationUpdated,
    }),
    [
      query,
      isEmbedded,
      registerSaveHandler,
      reportReadyToSave,
      reportLoggedOut,
      reportValidity,
      reportDirty,
      reportApplicationUpdated,
    ],
  );

  if (isEmbedded && (!hostOrigin || !applicationName)) {
    return (
      <StateScreen
        title={t(I18nKey.HostMisconfiguredTitle)}
        description={t(I18nKey.HostMisconfiguredDescription)}
      />
    );
  }

  return (
    <EditorHostContext.Provider value={host}>
      {children}
    </EditorHostContext.Provider>
  );
};

export const useHost = (): EditorHost => {
  const host = useContext(EditorHostContext);
  if (!host) throw new Error('useHost must be used inside HostProvider.');
  return host;
};
