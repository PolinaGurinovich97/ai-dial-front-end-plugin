# Embedded profile: an app rendered inside DIAL Chat in an iframe

Read the section for the role your app plays. Verify the details against the installed `@epam/ai-dial-visualizer-connector` README and types before relying on them; this profile summarizes DIAL Chat's behaviour as of connector 1.3.9 (December 2026) and may lag behind.

## Pick the role

DIAL Chat embeds third-party pages in several ways. Each uses a different protocol, so first decide which one the app is.

| Role | DIAL Chat shows it | Configured by | iframe-side API |
| --- | --- | --- | --- |
| **Quick App / application editor** (also DIAL Loop and other custom-type editors) | In the application editor, in place of the built-in form, to create or edit an application of a custom type | `dial:applicationTypeEditorUrl` in the application type schema (DIAL Core) | `AppsEditorClient` |
| **Custom Viewer** | In place of the message list and chat input for one application's conversations | `viewer_url` on the application, or `dial:applicationTypeViewerUrl` in its schema | `ChatVisualizerConnector` |
| **Visualizer, by MIME type** | In the attachment canvas, rendering one attachment of a given type (a chart, a map) | DIAL Chat's `CUSTOM_VISUALIZERS` (MIME type → URL) | `ChatVisualizerConnector` with `onData` |
| **Grouped visualizer, per application** | Inline in a message (with an expand-to-canvas control), rendering every attachment it claims from one application's response | DIAL Chat's `APPLICATION_VISUALIZERS` (application id → URL, optional `contentType` filter) | `ChatVisualizerConnector` with `onGroupedData` |

MCP Apps (tool UIs rendered from an MCP server) use the MCP Apps `ui/*` JSON-RPC protocol through a sandbox proxy, not this connector. They are outside this profile.

One app may play more than one role, for example an editor that is also a viewer. Keep one connector instance per role.

## Package

Install `@epam/ai-dial-visualizer-connector` (no peer dependencies, no runtime dependencies). It replaces the legacy `@epam/ai-dial-chat-visualizer-connector` and the connector enums from `@epam/ai-dial-shared`. Its enums are PascalCase (`VisualizerConnectorEvents.ReadyToInteract`, `AppsEditorMessages.TriggerSave`). Older DIAL docs still show the legacy imports; do not copy them into new code. The legacy `sendEditorMessage` and the `hostDomain` option are removed; migrate as the package README's migration sections describe.

Do not write raw `window.postMessage` / `addEventListener('message')` code for these protocols. The connector validates sender window, origin, direction, and field shapes.

## Host origin and framing

- The host origins the app trusts come from configuration (for example the template's `VITE_DIAL_HOST_ORIGIN` build variable or a runtime config file), never hard-coded in components. Use exact origins such as `https://chat.example.com`, and `http://localhost:…` for a local DIAL Chat. Never pass `'*'`: `AppsEditorClient` throws on it, and `ChatVisualizerConnector` would post every message to any parent page. Local development without a host runs with no connector (see Application structure).
- The DIAL Chat operator must add the app's origin to `ALLOWED_IFRAME_ORIGINS` in chat-api, the only source of its CSP `frame-src`, or the browser blocks the frame. This applies to editors, viewers, and visualizers alike.
- The server that serves the app must allow being framed by the DIAL Chat origin: set `Content-Security-Policy: frame-ancestors <dial-chat-origin>` and do not send `X-Frame-Options: DENY` or `SAMEORIGIN`.
- Never host a viewer or visualizer on the same origin as DIAL Chat: the visualizer iframe is granted both `allow-same-origin` and `allow-scripts`.
- Viewers and visualizers run in a sandboxed iframe with `allow-same-origin allow-scripts allow-modals allow-forms allow-downloads allow-popups allow-presentation`; top navigation is never allowed. Its `allow` list grants `clipboard-write`, `fullscreen`, `autoplay`, `web-share`, `encrypted-media`, and motion sensors. The editor iframe has no `sandbox` and only `allow="local-network-access=*"`, so clipboard writes from an editor may be refused. Verify any flow that relies on these inside the real host.
- Do not navigate `window.top`. Open external links in a new tab with `rel="noopener noreferrer"`.

## Authentication

No access token crosses the frame, and the DIAL Chat browser session does not hold one. The embedded app signs the user in on its own, against the same identity provider, using the `authProvider` query parameter as a hint. Plan for:

- A signed-out state inside the iframe, with a sign-in action.
- Third-party cookie and storage restrictions: an app on a different site from DIAL Chat runs as a third party in the iframe. Verify that its session survives in the target browsers (for example with partitioned cookies, or by hosting the app on the same site as DIAL Chat).
- Toolset, application-credential, and external-service sign-ins that the host performs on the app's request (Quick Apps only, see below). Credentials never cross the frame; the host reports only the outcome.

An app on the same site as DIAL Chat can sign in with the session of DIAL Chat's BFF (chat-api), which create-app sets up from `skills/create-app/templates/chat-bff-auth/` (`common/` plus `embedded/`):

- The app's own host routes `/api` to chat-api, and that host is listed in `AUTH_ADDITIONAL_CALLBACK_BASE_URLS`.
- Identity providers refuse to render in the iframe, so a click opens the sign-in in a window of its own. The BFF returns that window to `auth-complete.html`, which closes it.
- The frame polls `/auth/me` until the session exists, as DIAL Chat's overlay does. It does not wait on messages from the window, because the provider's pages may cut the link between the two windows.
- A Quick App reports a signed-out session with `sendLoggedOut()` through the template's `HostRequireAuth`.

## Quick App / application editor (`AppsEditorClient`)

**Query parameters** DIAL Chat appends (all optional, parse with `URLSearchParams`): `applicationName` (the message namespace: the application type schema's display name, use it verbatim), `id` (application id), `theme` (theme id), `authProvider`, `applicationCredentials` and `externalServiceLogin` (`"true"`/`"false"` capability flags, both `true` only when the deployment enables application authentication).

**Lifecycle** the host expects:

1. Create one `AppsEditorClient({ hostOrigin, applicationName, onMessage })`. Construction sends nothing.
2. When the UI has rendered: `sendReadyToInteract()`. The host removes its spinner. If no message at all arrives from the editor within 15 seconds, the host shows an "unresponsive" warning.
3. After the application model has loaded and saving is safe: `sendReadyToSave()`. This enables the host's Save and Preview. Never send it before the model is loaded; if loading fails, show the error and withhold it.
4. Keep the host informed: `sendValidityState(isValid)` whenever form validity changes (Save stays disabled while invalid) and `sendDirtyState(isDirty)` for unsaved edits.
5. On `AppsEditorMessages.TriggerSave`: validate `message.general` (the host-owned General step: name, description, icon, topics, version, locales) against your own schema, save, then `sendSaveSuccess(hasChanges)` or `sendSaveError(message)`. A `TRIGGER_SAVE` without `general` comes from Preview: save the editor's own data and answer the same way. The iframe stays mounted, hidden, during Preview.
   After the editor changes the application by itself (outside a `TRIGGER_SAVE`), `sendUpdatedApplication()` tells the host to reload it.
6. When the session resolves signed out: `sendLoggedOut()`. After sign-in and a successful model load, `sendReadyToSave()` again.
7. Optional host-performed sign-ins: `requestToolsetLogin(toolsetId)`, `requestToolsetLogout(toolsetId)`, `requestApplicationCredentials(appId)` (when `applicationCredentials=true`), `requestExternalServiceLogin(appId, serviceId, { offlineUsageConsent })` (when `externalServiceLogin=true`). Handle the `*_RESULT` messages in `onMessage`; the host may also send `TOOLSET_LOGIN_RESULT` unprompted for a login made elsewhere.
8. `destroy()` on teardown.

**Theme**: only the `theme` id in the URL. A theme change reloads the iframe with a new URL. **Language and direction**: the host sends none; the editor uses its own i18n and sets `lang`/`dir` itself.

## Custom Viewer (`ChatVisualizerConnector`)

- `appName` must equal the viewer title exactly: the application's display name in DIAL Chat's primary locale (when the application has its own `viewer_url`), or the schema's `dial:applicationTypeDisplayName`. Case and spaces matter, and it is never translated. Renaming the application breaks the handshake, and an application without a display name gets no viewer at all.
- **Query parameters**: `id`, `conversationId` (when a conversation is open), `theme`, `authProvider`.
- Call `sendReady()` and `sendReadyToInteract()`. The host then sends `SEND_VISUALIZE_DATA` with `mimeType: 'application/json'` and `visualizerData: { isPreview: false, conversationId?, layout: { width: 0, height: 0, themeId, currentLocale, dir } }` (the zero sizes are placeholders; size from the viewport), on each load, and resends it when the language changes. The theme and the conversation id are also in the iframe URL, so changing either reloads the viewer. Pass `currentLocale` to i18n, which sets `lang` and `dir`; do not write the host's `dir` to the document directly.
- After creating or changing a conversation through the DIAL API, send `VisualizerConnectorEvents.CreatedConversationSuccess` or `UpdatedConversationSuccess` with `payload: { conversation: { id } }`. Only the id is read; an event without a non-empty id is ignored, and repeats of the same event and id within a short window are dropped.
- `SEND_MESSAGE` is ignored for viewers.

## Visualizer (`ChatVisualizerConnector`)

- `appName` must equal the `title` of the visualizer's registry entry exactly, or the iframe never receives data.
- Handle `onData` (`visualizerData`, optional `mimeType`) for a MIME-type visualizer and `onGroupedData` (`attachments`, each with an absolute `url`, plus `layout`) for an application visualizer. The connector acknowledges requests automatically.
- Layout carries `width`, `height`, `mobileHeight`, and `themeId`. The host already picks the inline height from the registry entry's `height`/`mobileHeight` (falling back to `height`), so fill the frame rather than sizing it yourself. Locale and direction are not sent; follow the browser or render language-neutral content.
- `sendMessage(content)` posts a user message only when the operator enabled visualizer messages (`features.visualizerSendMessages`, env `ALLOW_VISUALIZER_SEND_MESSAGES`, off by default). The host drops it while a response streams, in a read-only (shared or published) conversation, and when sending is disabled; give the user feedback that does not depend on it arriving.

## Application structure

- Put all host communication in one bridge module (for example `src/host/`) that owns the connector, parses query parameters, and exposes theme, locale, ids, and lifecycle callbacks through a React context or provider. Presentational components never touch the connector or `window.parent`.
- Create the connector in an effect and `destroy()` it in the cleanup. React StrictMode mounts effects twice in development, so a missing cleanup produces duplicate listeners and duplicate lifecycle messages.
- Apply the host theme. With `DialThemeProvider` (dial-design's theme recipe, or the create-app theme templates without that plugin), the `theme` query parameter DIAL Chat sends (`light` or `dark`) is applied on load with no extra code, because the provider reads `?theme=`. Editors and viewers get a theme change as an iframe reload with a new `?theme=`. A visualizer's URL carries no theme: it passes `layout.themeId` from its data to `useDialTheme().setMode`. Either way, fall back to the default theme for an id the configuration does not define, since a DIAL deployment may add custom themes.
- The app must also run outside the iframe for local development: detect `window.parent === window` and use a development mode that skips the connector. To work on the host interaction without a DIAL Chat deployment, `npm run start:host` (create-app's `templates/e2e/embedded/`) runs the dev server inside the fake DIAL Chat host, whose controls send Save, Preview, data, and theme changes as DIAL Chat does.
- Design for the space the host gives: a viewer fills the conversation area, an editor fills the editor panel, a MIME-type visualizer fills the attachment canvas, and a grouped visualizer fits the fixed-height slot in a message. The responsive variants follow the iframe's width, so check narrow widths.

## Testing

Unit tests mock the connector at the module boundary. Test the lifecycle sequence (ready-to-interact, then ready-to-save only after the model loads), `TRIGGER_SAVE` success and failure, validity and dirty reporting, signed-out handling, and theme/locale application from host data.

End-to-end tests run the production build inside a fake DIAL Chat host (`e2e/host/` from create-app's `templates/e2e/embedded/`; `npm run test:e2e`). The host uses the connector's own host classes, `AppsEditorHost` and `VisualizerConnector`, on a separate origin, so the real postMessage, origin, and sandbox rules apply. Drive it through the `host` fixture (`open`, `expectReceived`, `triggerSave`, `sendData`, `sendGroupedData`); the `session` option switches the mocked BFF session to signed out. Every test runs in the `desktop`, `mobile`, and `webkit` projects, and `describeEmbeddedApp` (e2e/support/embedded-tests.ts) adds layout (LTR and RTL), axe, and BFF failure tests for the app inside the host; check new screens with `expectAccessible(page, { frame: APP_FRAME })` and `expectFitsViewport(await host.appFrame())`. Add a test to the role spec for each host interaction the app adds:

- Editor: `readyToSave` arrives only after the model loads; a valid save answers `SAVE_SUCCESS` with the right `hasChanges`, a refused one `SAVE_ERROR`; `VALIDITY_STATE` and `DIRTY_STATE` follow the form; `rejected()` stays empty.
- Viewer: the conversation events carry the id of the conversation the viewer created or changed.
- Visualizer: a real attachment fixture of the MIME type renders, and grouped attachments render in order.

Neither layer replaces a check inside a real DIAL Chat before release: the frame loads without CSP errors, the app's origin is in `ALLOWED_IFRAME_ORIGINS`, the handshake completes, sign-in works in the iframe through the identity provider, and theme changes apply.
