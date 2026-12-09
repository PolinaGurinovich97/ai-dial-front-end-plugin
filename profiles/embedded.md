# Embedded profile: an app rendered inside DIAL Chat in an iframe

Read the section for the role your app plays. Verify the details against the installed `@epam/ai-dial-visualizer-connector` README and types before relying on them; this profile summarizes DIAL Chat's behaviour as of connector 1.3.x and may lag behind.

## Pick the role

DIAL Chat embeds third-party pages in several ways. Each uses a different protocol, so first decide which one the app is.

| Role | DIAL Chat shows it | Configured by | iframe-side API |
| --- | --- | --- | --- |
| **Quick App / application editor** | In the application editor, in place of the built-in form, to create or edit an application of a custom type | `dial:applicationTypeEditorUrl` in the application type schema (DIAL Core) | `AppsEditorClient` |
| **Custom Viewer** | In place of the message list and chat input for one application's conversations | `viewer_url` on the application, or `dial:applicationTypeViewerUrl` in its schema | `ChatVisualizerConnector` |
| **Visualizer** | Inside a message, rendering one attachment type (a chart, a map) | DIAL Chat's `CUSTOM_VISUALIZERS` / `APPLICATION_VISUALIZERS` | `ChatVisualizerConnector` |

MCP Apps (tool UIs rendered from an MCP server) use the MCP Apps `ui/*` JSON-RPC protocol through a sandbox proxy, not this connector. They are outside this profile.

One app may play more than one role, for example an editor that is also a viewer. Keep one connector instance per role.

## Package

Install `@epam/ai-dial-visualizer-connector` (no peer dependencies, no runtime dependencies). It replaces the legacy `@epam/ai-dial-chat-visualizer-connector` and the connector enums from `@epam/ai-dial-shared`. Its enums are PascalCase (`VisualizerConnectorEvents.ReadyToInteract`, `AppsEditorMessages.TriggerSave`). Older DIAL docs still show the legacy imports; do not copy them into new code.

Do not write raw `window.postMessage` / `addEventListener('message')` code for these protocols. The connector validates sender window, origin, direction, and field shapes.

## Host origin and framing

- The host origins the app trusts come from configuration (for example the template's `VITE_DIAL_HOST_ORIGIN` build variable or a runtime config file), never hard-coded in components. Use exact origins such as `https://chat.example.com`, and `http://localhost:…` for a local DIAL Chat. Never pass `'*'`: `AppsEditorClient` throws on it, and `ChatVisualizerConnector` would post every message to any parent page. Local development without a host runs with no connector (see Application structure).
- The DIAL Chat operator must add the app's origin to `ALLOWED_IFRAME_ORIGINS` in chat-api, or the browser blocks the frame with a CSP `frame-src` error.
- The server that serves the app must allow being framed by the DIAL Chat origin: set `Content-Security-Policy: frame-ancestors <dial-chat-origin>` and do not send `X-Frame-Options: DENY` or `SAMEORIGIN`.
- Never host a viewer or visualizer on the same origin as DIAL Chat: the visualizer iframe is granted both `allow-same-origin` and `allow-scripts`.
- The iframe may be sandboxed. Popups, native form submission, and downloads can be blocked depending on the host version. Verify any flow that relies on them inside the real host.
- Do not navigate `window.top`. Open external links in a new tab with `rel="noopener noreferrer"`.

## Authentication

No access token crosses the frame, and the DIAL Chat browser session does not hold one. The embedded app signs the user in on its own, against the same identity provider, using the `authProvider` query parameter as a hint. Plan for:

- A signed-out state inside the iframe, with a sign-in action.
- Third-party cookie and storage restrictions: an app on a different site from DIAL Chat runs as a third party in the iframe. Verify that its session survives in the target browsers (for example with partitioned cookies, or by hosting the app on the same site as DIAL Chat).
- Toolset, application-credential, and external-service sign-ins that the host performs on the app's request (Quick Apps only, see below). Credentials never cross the frame; the host reports only the outcome.

## Quick App / application editor (`AppsEditorClient`)

**Query parameters** DIAL Chat appends (all optional, parse with `URLSearchParams`): `applicationName` (the message namespace, use it verbatim), `id` (application id), `theme` (theme id), `authProvider`, `applicationCredentials` and `externalServiceLogin` (`"true"`/`"false"` capability flags).

**Lifecycle** the host expects:

1. Create one `AppsEditorClient({ hostOrigin, applicationName, onMessage })`. Construction sends nothing.
2. When the UI has rendered: `sendReadyToInteract()`. The host removes its spinner. If the host hears nothing for about 15 seconds, it shows an "unresponsive" warning.
3. After the application model has loaded and saving is safe: `sendReadyToSave()`. This enables the host's Save and Preview. Never send it before the model is loaded; if loading fails, show the error and withhold it.
4. Keep the host informed: `sendValidityState(isValid)` whenever form validity changes (Save stays disabled while invalid) and `sendDirtyState(isDirty)` for unsaved edits.
5. On `AppsEditorMessages.TriggerSave`: validate `message.general` (the host-owned General step: name, description, icon, topics, version, locales) against your own schema, save, then `sendSaveSuccess(hasChanges)` or `sendSaveError(message)`.
6. When the session resolves signed out: `sendLoggedOut()`. After sign-in and a successful model load, `sendReadyToSave()` again.
7. Optional host-performed sign-ins: `requestToolsetLogin(toolsetId)`, `requestToolsetLogout(toolsetId)`, `requestApplicationCredentials(appId)` (when `applicationCredentials=true`), `requestExternalServiceLogin(appId, serviceId, { offlineUsageConsent })` (when `externalServiceLogin=true`). Handle the `*_RESULT` messages in `onMessage`; the host may also send `TOOLSET_LOGIN_RESULT` unprompted for a login made elsewhere.
8. `destroy()` on teardown.

**Theme**: only the `theme` id in the URL. A theme change reloads the iframe with a new URL. **Language and direction**: the host sends none; the editor uses its own i18n and sets `lang`/`dir` itself.

## Custom Viewer (`ChatVisualizerConnector`)

- `appName` must equal the viewer title exactly: the application's display name, or the schema's `dial:applicationTypeDisplayName`. Case and spaces matter, and it is never translated. Renaming the application breaks the handshake.
- **Query parameters**: `id`, `conversationId` (when a conversation is open), `theme`, `authProvider`.
- Call `sendReady()` and `sendReadyToInteract()`. The host then sends `SEND_VISUALIZE_DATA` with `visualizerData: { isPreview: false, conversationId?, layout: { themeId, currentLocale, dir } }`, on each load, and resends it when the language changes. The theme and the conversation id are also in the iframe URL, so changing either reloads the viewer. Pass `currentLocale` to i18n, which sets `lang` and `dir`; do not write the host's `dir` to the document directly.
- After creating or changing a conversation through the DIAL API, send `VisualizerConnectorEvents.CreatedConversationSuccess` or `UpdatedConversationSuccess` with `payload: { conversation: { id } }`. Only the id is read.
- `SEND_MESSAGE` is ignored for viewers.

## Visualizer (`ChatVisualizerConnector`)

- `appName` is the visualizer name configured in DIAL Chat.
- Handle `onData` (`visualizerData`, optional `mimeType`) and, for grouped attachments, `onGroupedData` (`attachments` plus `layout`). The connector acknowledges requests automatically.
- Layout carries `width`, `height`, `mobileHeight`, and `themeId`. Locale and direction are not sent; follow the browser or render language-neutral content.
- `sendMessage(content)` works only when the operator enabled visualizer messages (`ALLOW_VISUALIZER_SEND_MESSAGES`).

## Application structure

- Put all host communication in one bridge module (for example `src/host/`) that owns the connector, parses query parameters, and exposes theme, locale, ids, and lifecycle callbacks through a React context or provider. Presentational components never touch the connector or `window.parent`.
- Create the connector in an effect and `destroy()` it in the cleanup. React StrictMode mounts effects twice in development, so a missing cleanup produces duplicate listeners and duplicate lifecycle messages.
- Apply the host theme. With dial-design's theme recipe (`DialThemeProvider`), the `theme` query parameter DIAL Chat sends (`light` or `dark`) is applied on load with no extra code, because the provider reads `?theme=`. Editors and viewers get a theme change as an iframe reload with a new `?theme=`. A visualizer's URL carries no theme: it applies `layout.themeId` from its data. Without the recipe, write the theme's tokens to `<html>` yourself. Either way, fall back to the default theme for an id the configuration does not define, since a DIAL deployment may add custom themes.
- The app must also run outside the iframe for local development: detect `window.parent === window` and use a development mode that skips the connector.
- Design for the space the host gives: a viewer fills the conversation area, an editor fills the editor panel, a visualizer fits a message bubble. Check narrow widths.

## Testing

Mock the connector at the module boundary. Test the lifecycle sequence (ready-to-interact, then ready-to-save only after the model loads), `TRIGGER_SAVE` success and failure, validity and dirty reporting, signed-out handling, and theme/locale application from host data. Before release, verify the app inside a real DIAL Chat environment: frame loads without CSP errors, the handshake completes, sign-in works in the iframe, and theme changes apply.
