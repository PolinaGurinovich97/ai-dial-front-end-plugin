/*
 * The contract between the pages in e2e/host/ (the fake DIAL Chat host and
 * the untrusted page) and the Playwright tests that drive them.
 */
import type { AppsEditorHostMessage } from '@epam/ai-dial-visualizer-connector';

/** Dispatched on `window` each time the host accepts a message from the app. */
export const HOST_CHANGE_EVENT = 'dialhost:change';

/** The embedded roles the fake host can play, as DIAL Chat does. */
export enum HostRole {
  Editor = 'editor',
  Viewer = 'viewer',
  Visualizer = 'visualizer',
}

/** Query parameters of the fake host page. */
export enum HostPageParam {
  Role = 'role',
  /** Editor: `applicationName`. Viewer and visualizer: the protocol name (viewer title, visualizer registry title). */
  Name = 'name',
  Theme = 'theme',
  Locale = 'locale',
  Dir = 'dir',
  ApplicationId = 'id',
  ConversationId = 'conversationId',
  AuthProvider = 'authProvider',
  ApplicationCredentials = 'applicationCredentials',
  ExternalServiceLogin = 'externalServiceLogin',
  /** Viewer only: `false` skips the SEND_VISUALIZE_DATA DIAL Chat sends after the handshake. */
  AutoSendData = 'autoSendData',
}

/** A message the app sent, as the host understood it: the type without the `${name}/` prefix. */
export interface ReceivedMessage {
  type: string;
  payload?: unknown;
  /** The whole message as posted. */
  raw: unknown;
}

/** Outcome of a request the host sent (viewer and visualizer data). */
export interface RequestOutcome {
  type: string;
  acknowledged: boolean;
  error?: string;
}

/** What a test can read and do through `window.dialHost`. */
export interface FakeHost {
  role: HostRole;
  /** Messages the host accepted, in arrival order. */
  received: ReceivedMessage[];
  /**
   * Editor only: messages from the app's window and origin that DIAL Chat's
   * parser rejects (wrong namespace, missing or mistyped fields).
   */
  rejected: unknown[];
  /** Viewer and visualizer: every request the host sent, with its outcome. */
  requests: RequestOutcome[];
  /** Editor: posts TRIGGER_SAVE. Omit `general` for the save DIAL Chat's Preview asks for. */
  triggerSave: (general?: unknown) => void;
  /** Editor: posts any other host message (toolset or external-service login results). */
  sendEditorMessage: (message: AppsEditorHostMessage) => void;
  /** Viewer and visualizer: SEND_VISUALIZE_DATA; resolves once the app acknowledges it. */
  sendData: (payload: unknown) => Promise<void>;
  /** Visualizer per application: SEND_GROUPED_VISUALIZE_DATA; resolves once acknowledged. */
  sendGroupedData: (payload: unknown) => Promise<void>;
}

export interface ViewerContextOptions {
  themeId: string;
  locale: string;
  dir: string;
  conversationId?: string;
}

/** The data DIAL Chat sends a viewer after the handshake: no attachment, only the context. */
export const viewerContext = ({
  themeId,
  locale,
  dir,
  conversationId,
}: ViewerContextOptions) => ({
  mimeType: 'application/json',
  visualizerData: {
    isPreview: false,
    ...(conversationId ? { conversationId } : {}),
    layout: { width: 0, height: 0, themeId, currentLocale: locale, dir },
  },
});

/** What a test can read and do through `window.untrustedHost` on untrusted.html. */
export interface UntrustedPage {
  /** Everything the app posted to this page. */
  received: unknown[];
  /** Posts to the app with the wildcard target. */
  send: (message: unknown) => void;
}

declare global {
  interface Window {
    dialHost: FakeHost;
    untrustedHost: UntrustedPage;
  }
}
