---
paths:
  - 'src/**/*.ts'
  - 'src/**/*.tsx'
---

# Apps embedded in DIAL Chat

Applies to applications that DIAL Chat renders in an iframe: Quick Apps and other application editors, Custom Viewers, and visualizers. The full contract is in the dial-frontend plugin's `profiles/embedded.md`; this file holds the rules that must always hold.

Use `@epam/ai-dial-visualizer-connector`: `AppsEditorClient` for application editors, `ChatVisualizerConnector` for viewers and visualizers. Do not hand-write `postMessage` or `message` listeners for these protocols, and do not import the legacy `@epam/ai-dial-chat-visualizer-connector` or the connector enums from `@epam/ai-dial-shared`.

Keep all host communication in one bridge module that exposes host data (theme, locale, ids) and lifecycle callbacks through a provider. Presentational components never reference the connector, `window.parent`, or `window.top`. Create the connector in an effect and destroy it in the cleanup.

Outside an iframe (`window.parent === window`) the app runs without a connector, for local development. Inside one, a missing host origin or protocol name shows a `StateScreen` explaining the misconfiguration instead of failing silently.

Trusted host origins come from configuration and are exact origins, `http://localhost:…` for a local DIAL Chat included. Never pass `'*'`: `AppsEditorClient` throws on it, and `ChatVisualizerConnector` would post every message to any parent page.

The protocol name is used verbatim. Editors take it from the `applicationName` query parameter. Viewers and visualizers take it from configuration, and it must equal the viewer title (the application's display name) or the configured visualizer name exactly: never translated or derived, and renaming the application breaks the handshake.

Treat every query parameter as optional and every message payload, including `general`, `visualizerData`, and credential results, as untrusted input to validate. No token, credential, or secret is ever sent through `postMessage` or bundled into the client.

Report lifecycle state truthfully:

- Editors: `sendReadyToInteract()` once the UI has rendered (the host warns that the editor is unresponsive after about 15 seconds); `sendReadyToSave()` only after the model has loaded, and again after a later sign-in; `sendLoggedOut()` when the session is signed out; validity and dirty state whenever they change; and exactly one save result for each `TRIGGER_SAVE`.
- Viewers: `sendReady()` and `sendReadyToInteract()`, then `CreatedConversationSuccess` or `UpdatedConversationSuccess` with the conversation id after creating or changing a conversation through the DIAL API.

Apply the host's theme id, falling back to the default theme for an id the configuration does not define. A viewer passes the host's `currentLocale` to i18n, which sets `lang` and `dir` (see the RTL rule); the host's `dir` is not written to the document directly. Editors and visualizers manage language and direction themselves.

Do not navigate the top window; open external links in a new tab with `rel="noopener noreferrer"`.
