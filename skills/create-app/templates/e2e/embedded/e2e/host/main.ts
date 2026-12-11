/*
 * A fake DIAL Chat host for end-to-end tests. It embeds the app the way DIAL
 * Chat does and talks to it through the host half of
 * @epam/ai-dial-visualizer-connector (AppsEditorHost, VisualizerConnector),
 * the same code DIAL Chat runs, so a protocol mistake fails here and not only
 * inside a real deployment.
 *
 * Tests drive it through `window.dialHost` (see fake-host.ts); a person uses
 * the controls beside the frame (controls.ts, `npm run start:host`).
 */
import {
  AppsEditorHost,
  type AppsEditorHostMessage,
  AppsEditorMessages,
  parseAppsEditorClientMessage,
  VisualizerConnector,
  VisualizerConnectorRequests,
} from '@epam/ai-dial-visualizer-connector';

import { APP_ORIGIN } from '../support/servers';
import { mountControls } from './controls';
import {
  type FakeHost,
  HOST_CHANGE_EVENT,
  HostPageParam,
  HostRole,
  type ReceivedMessage,
  type RequestOutcome,
} from './fake-host';

/* Set by start.mjs to the dev server; the end-to-end build embeds APP_ORIGIN. */
declare const __DIAL_E2E_APP_ORIGIN__: string | undefined;
const appOrigin =
  typeof __DIAL_E2E_APP_ORIGIN__ === 'string'
    ? __DIAL_E2E_APP_ORIGIN__
    : APP_ORIGIN;

const RESPONSE_SUFFIX = '/RESPONSE';
/* DIAL Chat waits this long for a visualizer to answer a request. */
const REQUEST_TIMEOUT_MS = 10_000;

const params = new URLSearchParams(window.location.search);
const read = (name: HostPageParam): string | undefined =>
  params.get(name) ?? undefined;

const isHostRole = (value: string): value is HostRole =>
  (Object.values(HostRole) as string[]).includes(value);

const requestedRole = read(HostPageParam.Role) ?? HostRole.Editor;
/* An unknown role (a typo, or the create-app profile name quick-app) is reported below, not guessed. */
const role = isHostRole(requestedRole) ? requestedRole : undefined;
const name = read(HostPageParam.Name) ?? '';
const themeId = read(HostPageParam.Theme) ?? 'light';
const locale = read(HostPageParam.Locale) ?? 'en';
const dir = read(HostPageParam.Dir) ?? 'ltr';

const frameRoot = document.getElementById('frame-root') as HTMLElement;
const logList = document.getElementById('log') as HTMLOListElement;

const log = (line: string): void => {
  const item = document.createElement('li');
  item.textContent = line;
  logList.append(item);
};

const received: ReceivedMessage[] = [];
const rejected: unknown[] = [];
const requests: RequestOutcome[] = [];

const receive = (message: ReceivedMessage): void => {
  received.push(message);
  log(`← ${message.type}`);
  window.dispatchEvent(new Event(HOST_CHANGE_EVENT));
};

/* The query DIAL Chat appends for each role; a parameter the test leaves out is not sent. */
const buildAppUrl = (names: HostPageParam[]): string => {
  const url = new URL('/', appOrigin);
  for (const param of names) {
    const value = read(param);
    if (value !== undefined) url.searchParams.set(param, value);
  }
  return url.toString();
};

const notAvailable = (role: HostRole, what: string) => (): never => {
  throw new Error(`${what} is not available for the ${role} role.`);
};

/* ------------------------------------------------------------------ editor */

const startEditor = (role: HostRole): FakeHost => {
  const url = new URL(
    buildAppUrl([
      HostPageParam.ApplicationId,
      HostPageParam.AuthProvider,
      HostPageParam.ApplicationCredentials,
      HostPageParam.ExternalServiceLogin,
    ]),
  );
  if (name) url.searchParams.set('applicationName', name);
  url.searchParams.set('theme', themeId);

  /* DIAL Chat's editor iframe has no sandbox. */
  const iframe = document.createElement('iframe');
  iframe.title = 'Application editor';
  iframe.setAttribute('allow', 'local-network-access=*');
  frameRoot.append(iframe);
  const target = iframe.contentWindow as Window;

  const host = new AppsEditorHost({
    targetWindow: target,
    targetOrigin: appOrigin,
    applicationName: name,
    onMessage: (message) =>
      receive({
        type: message.type,
        payload: 'payload' in message ? message.payload : undefined,
        raw: message,
      }),
  });

  /* AppsEditorHost drops what it cannot parse; record it, so a test can fail on it. */
  window.addEventListener('message', (event) => {
    if (event.source !== target || event.origin !== appOrigin) return;
    if (!parseAppsEditorClientMessage(event.data, name)) {
      rejected.push(event.data);
      log(`✗ rejected ${JSON.stringify(event.data)}`);
    }
  });

  iframe.src = url.toString();

  const send = (message: AppsEditorHostMessage): void => {
    log(`→ ${message.type}`);
    host.send(message);
  };

  return {
    role,
    received,
    rejected,
    requests,
    triggerSave: (general) =>
      send(
        general === undefined
          ? { type: AppsEditorMessages.TriggerSave }
          : { type: AppsEditorMessages.TriggerSave, general },
      ),
    sendEditorMessage: send,
    sendData: notAvailable(role, 'sendData'),
    sendGroupedData: notAvailable(role, 'sendGroupedData'),
  };
};

/* ------------------------------------------------- viewer and visualizer */

const startVisualizer = (role: HostRole): FakeHost => {
  const appUrl =
    role === HostRole.Viewer
      ? (() => {
          const url = new URL(
            buildAppUrl([
              HostPageParam.ApplicationId,
              HostPageParam.ConversationId,
              HostPageParam.AuthProvider,
            ]),
          );
          url.searchParams.set('theme', themeId);
          return url.toString();
        })()
      : /* A visualizer's URL carries no query. */
        new URL('/', appOrigin).toString();

  /* VisualizerConnector mounts the iframe with DIAL Chat's sandbox and allow list. */
  const connector = new VisualizerConnector(frameRoot, {
    domain: appUrl,
    visualizerName: name,
    requestTimeout: REQUEST_TIMEOUT_MS,
  });
  const iframe = frameRoot.querySelector('iframe') as HTMLIFrameElement;
  iframe.title = role === HostRole.Viewer ? 'Custom viewer' : 'Visualizer';

  /* VisualizerConnector hides READY and READY_TO_INTERACT from subscribers; record every unsolicited message. */
  const prefix = `${name}/`;
  window.addEventListener('message', (event) => {
    if (event.source !== iframe.contentWindow) return;
    const type: unknown = event.data?.type;
    if (
      typeof type !== 'string' ||
      !type.startsWith(prefix) ||
      type.endsWith(RESPONSE_SUFFIX)
    ) {
      return;
    }
    receive({
      type: type.slice(prefix.length),
      payload: event.data.payload,
      raw: event.data,
    });
  });

  const request = async (
    type: VisualizerConnectorRequests,
    payload: unknown,
  ): Promise<void> => {
    const outcome: RequestOutcome = { type, acknowledged: false };
    requests.push(outcome);
    log(`→ ${type}`);
    try {
      await connector.send(type, payload);
      outcome.acknowledged = true;
      log(`← ${type}${RESPONSE_SUFFIX}`);
    } catch (error) {
      outcome.error = String(error);
      log(`✗ ${type}: ${outcome.error}`);
      throw error;
    }
  };

  /* After the handshake DIAL Chat sends a viewer its context: no attachment, only the layout. */
  if (
    role === HostRole.Viewer &&
    read(HostPageParam.AutoSendData) !== 'false'
  ) {
    const conversationId = read(HostPageParam.ConversationId);
    void request(VisualizerConnectorRequests.SendVisualizeData, {
      mimeType: 'application/json',
      visualizerData: {
        isPreview: false,
        ...(conversationId ? { conversationId } : {}),
        layout: { width: 0, height: 0, themeId, currentLocale: locale, dir },
      },
    }).catch(() => undefined);
  }

  return {
    role,
    received,
    rejected,
    requests,
    triggerSave: notAvailable(role, 'triggerSave'),
    sendEditorMessage: notAvailable(role, 'sendEditorMessage'),
    sendData: (payload) =>
      request(VisualizerConnectorRequests.SendVisualizeData, payload),
    sendGroupedData: (payload) =>
      request(VisualizerConnectorRequests.SendGroupedVisualizeData, payload),
  };
};

if (role) {
  window.dialHost =
    role === HostRole.Editor ? startEditor(role) : startVisualizer(role);
  log(`host: ${role} "${name}", theme ${themeId}`);
  mountControls(window.dialHost, { log, themeId, locale, dir });
} else {
  const message = `Unknown role "${requestedRole}". Use ?role= with one of: ${Object.values(HostRole).join(', ')}.`;
  frameRoot.append(
    Object.assign(document.createElement('p'), {
      role: 'alert',
      textContent: message,
    }),
  );
  log(`✗ ${message}`);
}
