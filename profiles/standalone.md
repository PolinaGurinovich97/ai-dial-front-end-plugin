# Standalone profile: an app served on its own origin

Read only the sections relevant to the requested change. Inspect the checked-in configuration for exact versions, ports, and paths; this document describes ownership and defaults, not a snapshot of any one project. DIAL Models Garden is a reference implementation of this profile.

## Dependencies and MCP

Use the package manager and lockfile the project already has (npm in DIAL apps). Prefer installed versions for ordinary work. For an upgrade, record the previous and target versions and read the package's migration notes. Pin exact versions in new apps, as DIAL apps do.

Register the `ai-dial-ui-kit` MCP server in the project's `.mcp.json` when it is missing and the installed kit ships `dist/mcp-server.cjs`. It needs `@modelcontextprotocol/sdk` (an optional peer of the kit) as a dev dependency.

The kit has two subpath entries besides the root: `@epam/ai-dial-ui-kit/grid` (the same `Grid` as the root, which pulls in ag-grid either way) and `@epam/ai-dial-ui-kit/editors` (`LazyMarkdownEditor`). The Markdown editor needs `@uiw/react-md-editor`, the kit's other optional peer; install it only when the app uses the editor. Merge into an existing `.mcp.json` without touching other servers, and do not copy another machine's MCP permissions, tokens, or settings.

## Styling

The application owns its Tailwind theme and document defaults. The DIAL setup, as in Models Garden:

- `src/styles/index.css` declares `@layer ui;` (plus `shared` when the chat-shared stylesheet is used), imports `@epam/ai-dial-ui-kit/styles.css`, then Tailwind's theme as `reference inline`, the app's `tailwind-theme.css`, preflight, `base.css`, and utilities with explicit `@source` entries for app sources and the kit's `dist/components`.
- `src/styles/tailwind-theme.css` is a copy of ai-dial-chat's `tools/tailwind/theme.css`. It maps DIAL theme variables to Tailwind keys and defines the custom variants: `mobile` / `desktop` (the default pair at 1280px) and `phone` / `tablet` / `tablet-up` (at 768px, for designs with a distinct phone or tablet layout). Record the source revision in a comment and keep it in sync; do not add app-only tokens to it.
- `src/styles/base.css` holds document defaults (`html, body, #root` sizing and colors, base font size, focus and skip-link styles).

Keep Tailwind directives in CSS; use SCSS only for a demonstrated need. Import styles once. Inspect the installed kit stylesheet before changing cascade layers or source scans, and verify actual rendered controls afterwards.

## Application boundary

A standalone app usually talks to DIAL through a backend-for-frontend (BFF) that holds the session; the browser does not hold DIAL credentials. The Vite dev server proxies `/api` to the BFF. Read the actual runtime configuration and API adapter before changing routing or session behaviour, and do not invent endpoint contracts when the BFF contract is unavailable.

When the BFF is DIAL Chat's chat-api, the app can use its session, which create-app sets up from `skills/create-app/templates/chat-bff-auth/` (`common/` plus `standalone/`). The session is a host-only cookie, and every request that changes data also carries the `X-CSRF-Token` the BFF returns. chat-api's `CORS_ORIGIN` holds one origin, and DIAL Chat uses it. So the app is served on its own origin with `/api` routed to chat-api, and its origin is listed in `AUTH_ADDITIONAL_CALLBACK_BASE_URLS`. Requests go through the template's `apiFetch`, which handles the cookie, the CSRF token, and 401s, and the user comes from `useUser()`.

Keep public configuration separate from secrets. Client bundles never contain backend credentials or API keys. Handle loading and failure states through application services and providers.

No host iframe protocol is part of this profile. If the app must also run inside DIAL Chat, follow the embedded profile for that part.

## Theming

DIAL apps switch themes by setting the DIAL CSS variables (`--bg-layer-base`, `--text-primary`, …) on the document, from the theme configuration in epam/ai-dial-chat-themes, with the light palette as the Tailwind fallback. Light, dark, and system (follow the OS) are the standard modes.

New apps get this the same way DIAL Chat does it, from the dial-design plugin's standalone-app recipe when that plugin is installed, and otherwise from the create-app theme templates (`skills/create-app/templates/theme/`). Both provide:

- `src/theme/` with a bundled copy of the theme data (`dial-themes.json`);
- `DialThemeProvider` with `useDialTheme()`, which returns `mode`, `themeId`, and `setMode` (dial-design's recipe also adds a themed `image(key)`);
- `theme-init.js`, loaded in `<head>` so a reload does not flash the light theme.

The `?theme=dark` parameter previews a theme. Use one of these rather than writing a third. Components never branch on the theme: no `dark:` classes, fixed colours, or `isDark ? …` styles. Logos come in light and dark versions, and a region in a different theme wraps itself in the kit `ThemeScope`.

## Testing

Unit and component tests use Vitest and Testing Library, as the tests rule describes. End-to-end tests run the production build in Chromium (`e2e/` from create-app's `templates/e2e/common/` and `standalone/`; `npm run test:e2e`). They need no BFF: the `session` option switches the mocked `/api/v1/auth/me` between signed in and signed out, and `providers` sets what `/api/v1/auth/providers` lists, as a map from id to label. Any console error fails a test; `consoleErrors.ignore(pattern)` allows one the test expects (`BFF_FAILURE_ERRORS` lists those of a failing BFF). Every test runs in the `desktop`, `mobile` (360px, touch), and `webkit` projects. Call `expectAccessible(page)` (axe, WCAG 2.2 AA) and `expectFitsViewport(page, Direction.Rtl)` (overflow and touch targets) from `e2e/support/checks.ts` for each new screen and state, in both themes and both directions.

Add an end-to-end test for each user flow that crosses a page load, a navigation, or the BFF: sign-in and sign-out, a route the user can open directly, a form that saves through `apiFetch`, a 401 in the middle of a session, and a slow or failing BFF (route the endpoint to a delayed, 5xx, or aborted answer and check what the user sees). Answer other BFF endpoints with `page.route` in the test. Keep component behaviour in Vitest, where it runs faster.

## Tooling and migrations

Use the project's ESLint, Prettier, Vitest, and TypeScript commands. Preserve working configuration and add only necessary dependencies. An i18n migration moves whole component interactions, including accessible names and tests, and records remaining work.

Large visual migrations may benefit from before/after screenshots and separate work areas. These are optional techniques, not requirements for a small edit.
