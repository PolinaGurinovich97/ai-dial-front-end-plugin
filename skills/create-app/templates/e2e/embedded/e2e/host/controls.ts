/*
 * Controls beside the embedded app, for working on it by hand in the fake
 * host (`npm run start:host`): DIAL Chat's Save and Preview for an editor,
 * the data DIAL Chat sends for a viewer or visualizer, a theme switch, and
 * the state the app has reported. Tests do not use them; they call
 * `window.dialHost` directly.
 */
import {
  AppsEditorEvents,
  AppsEditorMessages,
  VisualizerConnectorEvents,
} from '@epam/ai-dial-visualizer-connector';

import {
  type FakeHost,
  HOST_CHANGE_EVENT,
  HostPageParam,
  HostRole,
  type ReceivedMessage,
  viewerContext,
  type ViewerContextOptions,
} from './fake-host';

interface ControlsOptions extends ViewerContextOptions {
  log: (line: string) => void;
}

const THEMES = ['light', 'dark'];

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  properties: Partial<HTMLElementTagNameMap[K]> = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
};

const lastOf = (
  received: ReceivedMessage[],
  types: string[],
): ReceivedMessage | undefined =>
  [...received].reverse().find(({ type }) => types.includes(type));

const field = (
  received: ReceivedMessage[],
  type: string,
  key: string,
): unknown => {
  const payload = lastOf(received, [type])?.payload;
  return typeof payload === 'object' && payload !== null
    ? (payload as Record<string, unknown>)[key]
    : undefined;
};

const describe = (value: unknown): string =>
  value === undefined ? '—' : String(value);

/*
 * A theme change reloads an editor or viewer with a new URL, as in DIAL Chat.
 * A theme opened through `?theme=` that is not in the list is offered too, so
 * the switch shows the theme in use.
 */
const themeSwitch = (themeId: string): HTMLElement => {
  const themes = THEMES.includes(themeId) ? THEMES : [...THEMES, themeId];
  const select = element(
    'select',
    { id: 'host-theme' },
    themes.map((id) =>
      element('option', { value: id, selected: id === themeId }, [id]),
    ),
  );
  select.addEventListener('change', () => {
    const url = new URL(window.location.href);
    url.searchParams.set(HostPageParam.Theme, select.value);
    window.location.assign(url);
  });
  return element('label', {}, ['Host theme ', select]);
};

const jsonInput = (label: string, value: unknown): HTMLTextAreaElement =>
  element('textarea', {
    ariaLabel: label,
    rows: 8,
    spellcheck: false,
    value: JSON.stringify(value, null, 2),
  });

/*
 * Empty input is an error unless `emptyValue` is given: DIAL Chat never sends
 * a data request without a payload.
 */
const parseJson = (
  input: HTMLTextAreaElement,
  log: ControlsOptions['log'],
  emptyValue?: unknown,
): { ok: true; value: unknown } | { ok: false } => {
  const text = input.value.trim();
  if (!text) {
    if (emptyValue !== undefined) return { ok: true, value: emptyValue };
    log(`✗ ${input.ariaLabel ?? 'JSON'} is empty`);
    return { ok: false };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    log(`✗ invalid JSON: ${String(error)}`);
    return { ok: false };
  }
};

const editorControls = (
  host: FakeHost,
  { log }: ControlsOptions,
): HTMLElement[] => {
  const status = element('dl');
  const general = jsonInput('General step (JSON)', { name: 'My application' });
  const save = element('button', { type: 'button' }, ['Save']);
  const preview = element('button', { type: 'button' }, ['Preview']);

  save.addEventListener('click', () => {
    const parsed = parseJson(general, log, {});
    if (parsed.ok) host.triggerSave(parsed.value);
  });
  /* Preview asks for a save of the editor's own data, without the General step. */
  preview.addEventListener('click', () => host.triggerSave());

  const render = (): void => {
    const { received } = host;
    const session = lastOf(received, [
      AppsEditorEvents.ReadyToSave,
      AppsEditorEvents.LoggedOut,
    ])?.type;
    const isValid = field(
      received,
      AppsEditorMessages.ValidityState,
      'isValid',
    );
    const lastSave = lastOf(received, [
      AppsEditorMessages.SaveSuccess,
      AppsEditorMessages.SaveError,
    ]);
    const rows: [string, string][] = [
      [
        'Ready to interact',
        describe(
          received.some(
            ({ type }) => type === AppsEditorEvents.ReadyToInteract,
          ),
        ),
      ],
      ['Session', describe(session)],
      ['Valid', describe(isValid)],
      [
        'Dirty',
        describe(field(received, AppsEditorMessages.DirtyState, 'isDirty')),
      ],
      ['Last save', lastSave ? JSON.stringify(lastSave.raw) : '—'],
    ];
    status.replaceChildren(
      ...rows.flatMap(([term, value]) => [
        element('dt', {}, [term]),
        element('dd', {}, [value]),
      ]),
    );
    /* DIAL Chat enables Save and Preview after ReadyToSave, and keeps Save disabled while invalid. */
    const isReady = session === AppsEditorEvents.ReadyToSave;
    save.disabled = !isReady || isValid === false;
    preview.disabled = !isReady;
  };

  window.addEventListener(HOST_CHANGE_EVENT, render);
  render();

  return [status, general, element('div', {}, [save, ' ', preview])];
};

const visualizerControls = (
  host: FakeHost,
  { log, ...context }: ControlsOptions,
): HTMLElement[] => {
  const status = element('p');
  const render = (): void => {
    const isReady = host.received.some(
      ({ type }) => type === VisualizerConnectorEvents.ReadyToInteract,
    );
    status.textContent = `Ready to interact: ${String(isReady)}`;
  };
  window.addEventListener(HOST_CHANGE_EVENT, render);
  render();

  const isViewer = host.role === HostRole.Viewer;
  /* A viewer gets the same context as after the handshake; a visualizer an attachment's data. */
  const layout = { width: 640, height: 360, themeId: context.themeId };
  const data = jsonInput(
    'Data (JSON)',
    isViewer
      ? viewerContext(context)
      : { mimeType: 'application/json', visualizerData: { layout } },
  );
  const sendData = element('button', { type: 'button' }, ['Send data']);
  sendData.addEventListener('click', () => {
    const parsed = parseJson(data, log);
    if (parsed.ok) void host.sendData(parsed.value).catch(() => undefined);
  });
  const buttons = element('div', {}, [sendData]);

  if (!isViewer) {
    const grouped = jsonInput('Grouped data (JSON)', {
      attachments: [
        {
          mimeType: 'application/json',
          url: 'https://example.com/attachment.json',
          visualizerData: {},
        },
      ],
      layout,
    });
    const sendGrouped = element('button', { type: 'button' }, [
      'Send grouped data',
    ]);
    sendGrouped.addEventListener('click', () => {
      const parsed = parseJson(grouped, log);
      if (parsed.ok) {
        void host.sendGroupedData(parsed.value).catch(() => undefined);
      }
    });
    buttons.append(' ', sendGrouped);
    return [status, data, grouped, buttons];
  }

  return [status, data, buttons];
};

export const mountControls = (
  host: FakeHost,
  options: ControlsOptions,
): void => {
  const root = document.getElementById('controls');
  if (!root) return;
  root.replaceChildren(
    element('h2', {}, [`Fake DIAL Chat · ${host.role}`]),
    themeSwitch(options.themeId),
    ...(host.role === HostRole.Editor
      ? editorControls(host, options)
      : visualizerControls(host, options)),
  );
};
