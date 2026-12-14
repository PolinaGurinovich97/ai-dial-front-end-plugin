---
name: create-app
description: Scaffold a new AI DIAL front-end application with React, Vite, strict TypeScript, Tailwind 4 with the DIAL theme, @epam/ai-dial-ui-kit, i18next, Vitest, ESLint, Prettier, and the UI-kit MCP server. Supports a standalone app or an app embedded in DIAL Chat's iframe as a Quick App (application editor), Custom Viewer, or visualizer. Use when the user wants to start a new DIAL app, not to change an existing one.
argument-hint: '<app-name> [standalone | quick-app | viewer | visualizer]'
disable-model-invocation: true
---

# Create a DIAL front-end application

The result matches the stack of ai-dial-chat. All templates live in [templates/](templates/); copy them, do not retype them.

## 1. Settle the inputs

Take what `$ARGUMENTS` gives and ask only for what is missing:

- **Directory name** (kebab-case). It must not exist, or must be empty. Never write into a non-empty directory.
- **Display title**. It is used as the page title and as the `app.name` translation.
- **Profile**: `standalone`, or embedded with a role: `quick-app` (application editor), `viewer` (Custom Viewer), or `visualizer`. Read the [embedded profile](../../profiles/embedded.md) role section for an embedded app before going on.
- **Standalone only**: the BFF URL to proxy `/api` to, if the app has a backend-for-frontend. No BFF means no proxy.
- **CI**: GitHub Actions or GitLab CI. Use GitLab CI when the user names it or the target directory is inside a git repository whose `origin` is on a GitLab host; otherwise GitHub Actions. Do not ask.
- **DIAL Chat BFF sign-in** (a standalone app with a BFF, or any embedded app): whether users sign in with the session of DIAL Chat's BFF (chat-api). If they do, the BFF is chat-api; a local one listens on `http://localhost:5000`.
  - chat-api keeps the session in a host-only cookie and accepts only one cross-origin frontend (`CORS_ORIGIN`, which DIAL Chat itself uses). So the app is always served on its own origin with `/api` routed to chat-api, and it never calls chat-api cross-origin.
  - An embedded app signs in in a window of its own, because identity providers refuse to render inside DIAL Chat's iframe.
  - An embedded app must be served from the same site as DIAL Chat: a host under the same registrable domain, such as `editor.example.com` next to `chat.example.com`. Browsers block or partition the cookies of a cross-site iframe, so a cross-site app never sees its session. Without such a host, the embedded app needs its own sign-in.

## 2. Check prerequisites

The stack requires Node.js 22.13 or later on the 22 line, or 24 or later, and npm 10.7 or later. ESLint 10 sets that floor; the kit alone needs 22.2. Check `node -v` and `npm -v`, and stop with a clear message if they are older. Network access to the npm registry and GitHub is required.

## 3. Copy the templates

From this skill's directory:

1. Copy everything in `templates/base/` into the new directory, dotfiles included, and rename `gitignore` to `.gitignore` and `gitattributes` to `.gitattributes`. The base carries the app frame of DIAL Chat:
   - `src/app/RootErrorBoundary.tsx`: the kit `ErrorBoundary` around the whole app, so a render error shows a reload screen, not a blank page. It also renders the `#interactive-tooltip-portal` container the kit `InteractiveTooltip` needs; without it the tooltip panel renders nothing.
   - `src/app/chunk-load-recovery.ts`: reloads the page once when a lazy chunk fails after a redeploy (`vite:preloadError`), with a 10-second guard against reload loops.
   - `src/styles/preflight-v3.css`: restores two Tailwind 3 preflight rules (placeholder colour, `dialog` margin) that the unlayered Tailwind 4 preflight would otherwise force over the kit's. A copy of ai-dial-chat's `tools/tailwind/preflight-v3.css`.
2. Embedded apps:
   - Copy `templates/embedded/` over the result. It adds `.env.example`, `src/vite-env.d.ts`, `src/host/host-config.ts` with its test, and replaces `src/main.tsx`, `src/i18n/en.json`, and `src/i18n/i18n-keys.ts`.
   - Copy the role's host bridge from `templates/embedded/roles/<role>/` (`editor` for `quick-app`, `viewer`, or `visualizer`): `HostProvider.tsx` to `src/host/HostProvider.tsx`, and its `HostProvider.spec.tsx` to `src/host/tests/HostProvider.spec.tsx`.
   - The visualizer bridge handles both registrations: `onData` for a visualizer registered by MIME type and `onGroupedData` for one registered per application. Remove the one the visualizer does not use, with its test.
   - Do not copy the `roles/` folder itself into the app.
3. DIAL Chat BFF sign-in:
   - Copy `templates/chat-bff-auth/common/` over the result. Then copy `templates/chat-bff-auth/standalone/` for a standalone app, or `templates/chat-bff-auth/embedded/` for an embedded app, without its `roles/` folder.
   - Together they add `src/auth/` with its tests and replace `src/main.tsx`, `src/i18n/en.json`, and `src/i18n/i18n-keys.ts`. The embedded overlay also adds `public/auth-complete.html` and `public/auth-complete.js`.
   - Quick App: also copy from `templates/chat-bff-auth/embedded/roles/editor/` `HostRequireAuth.tsx` to `src/auth/`, its `HostRequireAuth.spec.tsx` to `src/auth/tests/`, and `main.tsx` over `src/main.tsx`. It passes the editor host's `reportLoggedOut` to `RequireAuth`, so DIAL Chat explains the missing `ReadyToSave` instead of reporting the editor as not ready.
   - `src/auth/` holds:
     - `auth-api.ts`: the session contract. `apiFetch` and `apiJson` send the cookie and the CSRF token, keep the token the BFF rotates, retry once after a CSRF rejection, and turn a 401 into `UnauthorizedError`.
     - `UserProvider.tsx`: `useUser()` returns `status`, `user`, `refresh`, and `signOut`.
     - `sign-in-state.ts`: the redirect-loop and sign-out markers.
     - `RequireAuth.tsx`, standalone: shows the kit `Spinner` while the session loads. A signed-out user goes straight to the only provider. The kit `LoginScreen` lists the providers instead when there are several, after a sign-out, or when a redirect came back without a session.
     - `RequireAuth.tsx`, embedded: shows the `Spinner`, then a kit `StateScreen` for a signed-out user. The screen has one "Log in" button for the provider the host named in `authProvider`, or one button per provider. A click opens the sign-in in a window of its own (`sign-in-window.ts`). The BFF returns that window to `auth-complete.html`, which closes it, and the frame polls `/auth/me` until the session exists. The screen says when the browser blocks the window or sign-in takes long. `onSignedOut` runs each time the session resolves signed out.
4. End-to-end tests (Playwright), for every app. They run the production build, served on a port of their own, and test what the app does in a browser whatever it renders. Every test runs in three projects: `desktop` (Chromium, 1280px), `mobile` (a 360px phone with touch), and `webkit` (Safari's engine). Tests for a part the app lacks (themes, the host theme sync, BFF sign-in) skip themselves with the reason.
   - Copy `templates/e2e/common/` over the result. It adds `e2e/support/servers.ts` (the app's test origin) and `e2e/support/fixtures.ts`: a mock of the BFF session endpoints (signed in or out, with a provider map), a guard that fails a test on any console error, `t()` for the English text of an i18n key, and `features`, which reports the optional parts the app has. Beside them, `e2e/support/projects.ts` (the three projects) and `e2e/support/checks.ts`: `expectAccessible` runs axe-core with the WCAG 2.2 A and AA rules, on the page or only on the app's frame; `expectFitsViewport` fails on content past the viewport edge, on sideways scrolling, and, at mobile widths, on touch targets under 44px, with the responsive-design audit's rules (the kit's target utilities count), in LTR and, with `dir` flipped after load, in RTL.
   - Standalone: copy `templates/e2e/standalone/` over the result. It adds `playwright.config.ts` and `e2e/app.spec.ts`: the app starts without console errors, fits the viewport with large enough touch targets in LTR and RTL, and has no axe violations in the light and dark themes; themes from `?theme=`, from storage across a reload, from the operating system in system mode, and the light fallback for an unknown id; and the sign-in flow: a signed-in user sees the app, a signed-out one goes straight to the only provider with the right `callbackUrl`, a sign-in that comes back without a session lists the providers instead of looping, several providers are listed with their sign-in links, and the sign-in screen passes axe and the layout check. BFF failures: a slow session check shows the busy state and then the app, a session check that gets a 5xx or no answer still lets the user sign in, and a failed provider list says so and loads on Retry.
   - Embedded: copy `templates/e2e/embedded/` over the result, without its `roles/` folder, then copy the role's spec from `templates/e2e/embedded/roles/<role>/` into `e2e/` (`editor.spec.ts` for `quick-app`, `viewer.spec.ts`, or `visualizer.spec.ts`). It adds:
     - `e2e/host/`: a fake DIAL Chat host page. It embeds the app in an iframe as DIAL Chat does and talks to it through the host half of `@epam/ai-dial-visualizer-connector` (`AppsEditorHost`, `VisualizerConnector`), the code DIAL Chat runs. Beside the frame it shows the state the app reported, DIAL Chat's Save and Preview (editor) or the data DIAL Chat sends (viewer, visualizer), a theme switch, and the message log. `untrusted.html` embeds the app on an origin it must not trust. `start.mjs` serves the app's dev server and the host page for `npm run start:host`.
     - `e2e/support/host-servers.ts` and `host-fixtures.ts`: the host's origins, and the common fixtures plus drivers for the host page and the untrusted page.
     - `playwright.config.ts`: builds the app with `VITE_DIAL_HOST_ORIGIN` set to the fake host and `VITE_DIAL_APP_NAME` to the test name, and serves both.
     - `e2e/support/embedded-tests.ts`: `describeEmbeddedApp(role)`, which every role spec calls: layout in LTR and RTL and axe (light and dark) for the app inside the host, the sign-in screen, and the same BFF failures as for a standalone app, inside the frame. Its fixtures also accept one known host-side console error: WebKit rejects the `allow-presentation` sandbox flag DIAL Chat's `VisualizerConnector` sets, in Safari as well.
     - The spec checks the protocol: the handshake, an answer to every save (editor) or acknowledged data (viewer, visualizer), messages DIAL Chat's parser accepts, the theme, the signed-out report, and that a page on another origin neither hears from the app nor controls it.
     - A visualizer: remove the spec's `describe` block for the registration it does not use, as with its bridge.
5. CI, for every app. It runs `npm ci`, `verify`, `build`, installs Chromium and WebKit, and runs `test:e2e`, keeping the Playwright report of a failed run for a week.
   - GitHub Actions: copy `templates/ci/github/` to `.github/` (it holds `workflows/ci.yml`). It runs on pull requests and on pushes to `main`; if the repository's default branch has another name, change it.
   - GitLab CI: copy `templates/ci/gitlab/gitlab-ci.yml` to `.gitlab-ci.yml`. It runs on merge requests and on the default branch, and caches npm in `.npm/`, which the base `.gitignore` and ESLint ignore.
6. Replace `__APP_TITLE__` in `index.html` and `src/i18n/en.json` with the display title.
7. Standalone app with a BFF, and any app with DIAL Chat BFF sign-in: add a `server.proxy` entry to `vite.config.ts` that sends `/api` to `process.env.BFF_PROXY_TARGET ?? '<the BFF URL>'` with `changeOrigin: true`. With DIAL Chat BFF sign-in, the proxy also carries the identity provider's return to `/api/v1/auth/callback/<provider>`, so the session cookie is set on the app's own origin.

## 4. Write package.json

Create it with `npm init -y`, then set:

- `"private": true`, `"type": "module"`, `"version": "0.1.0"`, `"engines": { "node": "^22.13.0 || >=24.0.0" }`. Remove `main`.
- Scripts:

  ```json
  {
    "start": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "lint": "eslint . --max-warnings 0",
    "lint:fix": "eslint . --fix",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "test": "vitest run",
    "test:watch": "vitest",
    "verify": "npm run typecheck && npm run lint && npm run format:check && npm test"
  }
  ```

- Add `"test:e2e": "playwright test"`. It stays out of `verify`, which must run without a browser.
- Embedded apps also get `"start:host": "node e2e/host/start.mjs <role>"`, with `editor` for `quick-app`, `viewer`, or `visualizer`.

## 5. Install dependencies

Install the current releases with exact versions, so the lockfile and `package.json` agree:

```sh
npm install --save-exact @epam/ai-dial-ui-kit react react-dom i18next react-i18next @fontsource-variable/inter
npm install --save-exact --save-dev typescript@~6.0 vite @vitejs/plugin-react tailwindcss @tailwindcss/vite \
  @types/react @types/react-dom @types/node vitest jsdom \
  @testing-library/react @testing-library/user-event @testing-library/jest-dom \
  eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-jsx-a11y-x eslint-plugin-tailwindcss eslint-config-prettier globals \
  prettier prettier-plugin-tailwindcss @modelcontextprotocol/sdk
```

- One major is pinned on purpose, as of December 2026: `typescript-eslint` 8 supports TypeScript below 6.1, and TypeScript 7 (the native compiler) is not supported. Before installing, check `npm view typescript-eslint peerDependencies`, and drop the pin once it supports TypeScript 7.
- Accessibility rules come from `eslint-plugin-jsx-a11y-x`, the eslint-community fork of `eslint-plugin-jsx-a11y`: the original accepts ESLint only up to 9, which is no longer supported. The fork's recommended rules match the original's under the `jsx-a11y-x/` prefix, so a disable comment names `jsx-a11y-x/<rule>`.
- Every app also installs `@playwright/test` and `@axe-core/playwright` as dev dependencies, then the browsers with `npx playwright install chromium webkit`. If the download fails, go on and list it in the next steps.
- Embedded apps also install `@epam/ai-dial-visualizer-connector`.
- Add `react-router` only if the user asked for several routes.
- If npm reports a peer conflict, resolve it by choosing compatible versions, usually the React range the kit declares. Never use `--force` or `--legacy-peer-deps` to hide it. Report the versions you chose.

## 6. Add the DIAL Tailwind theme

`src/styles/tailwind-theme.css` is a copy of ai-dial-chat's `tools/tailwind/theme.css`. It maps the DIAL theme variables to Tailwind keys and defines the responsive variants (`mobile`, `desktop`, and the design-driven `phone`, `tablet`, `tablet-up`). Fetch the current file and record where it came from:

```sh
curl -fsSL https://raw.githubusercontent.com/epam/ai-dial-chat/development/tools/tailwind/theme.css -o src/styles/tailwind-theme.css
git ls-remote https://github.com/epam/ai-dial-chat.git refs/heads/development
```

Put a comment at the top of the file: `/* Copied from epam/ai-dial-chat tools/tailwind/theme.css at development <short sha>. Keep it in sync; do not add app-only tokens. */`. If a local ai-dial-chat checkout is available, copying from it is fine; record that commit instead. If neither source is reachable, stop and tell the user, because the styles do not build without this file.

## 6b. Add light and dark themes

DIAL apps have light, dark, and system themes from epam/ai-dial-chat-themes. The kit's CSS reads every colour as a CSS variable, so applying a theme means writing the theme's tokens to `<html>`.

Both ways below produce the same thing: `src/theme/` with a bundled `dial-themes.json` and `DialThemeProvider`, whose `useDialTheme()` returns `mode`, `themeId`, and `setMode`, plus `public/theme-init.js`, which paints the stored theme before the bundle runs so a reload does not flash the light palette. The provider reads the `?theme=` query parameter, so `?theme=dark` previews a theme. In an embedded app this also applies the host theme: DIAL Chat passes exactly that parameter (`theme=light` or `theme=dark`) to editors and viewers.

- **With the dial-design plugin** (its `dial-design:dial-design-vibecode` skill is available): load that skill and write its standalone-app theme recipe with its `theme recipe` command. The command creates `src/theme/` (`dial-theme.ts`, `DialThemeProvider.tsx`, `dial-themes.json`) and `public/theme-init.js`, then prints the wiring steps; follow them. Do not copy or retype the recipe files by hand. Run the formatter afterwards; the recipe files follow their own style.
- **Without dial-design**, use the plugin's own theme templates:
  1. Fetch the theme data and record its revision. Do this first: if GitHub is not reachable, skip the rest of this step and list "light and dark themes" in the next steps.

     ```sh
     curl -fsSL https://raw.githubusercontent.com/epam/ai-dial-chat-themes/development/static/config.json -o src/theme/dial-themes.json
     git ls-remote https://github.com/epam/ai-dial-chat-themes.git refs/heads/development
     ```

  2. Copy `templates/theme/` over the result. It adds `src/theme/theme-config.ts`, `src/theme/DialThemeProvider.tsx` with its tests, and `public/theme-init.js`.
  3. Replace `__THEMES_REVISION__` in `src/theme/theme-config.ts` with the short sha.
  4. In `index.html`, add `<script src="/theme-init.js"></script>` to `<head>`, after the `<title>`.
  5. In `src/main.tsx`, wrap the content of `I18nextProvider` in `DialThemeProvider` (imported from `./theme/DialThemeProvider`), so it goes around `RootErrorBoundary` and the crash screen is themed too. Inside the boundary, an embedded app's `HostProvider` and a standalone app's `UserProvider` then sit within the theme, so the sign-in screen is themed as well. Place dial-design's provider the same way.

A viewer or visualizer also follows the theme id the host sends with its data. A visualizer's URL carries no `?theme=`, so this is the only way it gets the host theme. With either theme source, copy the role's `HostThemeSync.tsx` from `templates/embedded/roles/<role>/` to `src/host/HostThemeSync.tsx` and its `HostThemeSync.spec.tsx` to `src/host/tests/`, and render `<HostThemeSync />` inside `HostProvider`, before the app's content. With DIAL Chat BFF sign-in, put it before `UserProvider`, so the sign-in screen follows the host theme too. It passes `useHost().themeId` (viewer) or `useHost().layout.themeId` (visualizer) to `useDialTheme().setMode`. Do not copy it when this step was skipped: it imports `src/theme/`. Ids the theme data does not define fall back to the light theme.

## 7. Write the README and the deployment docs

A new app ships with documentation that matches what was just scaffolded, not a placeholder. Follow the patterns below. Write both from the real result of steps 1 to 6b: the chosen profile and role, the actual scripts, the dependencies installed, and the variables the app reads. Never leave template text, `TODO`, or a variable that nothing reads.

1. `README.md` in the app root, with a table of contents and these sections:
   - Overview: what the app is and its profile (standalone, or the embedded role and how DIAL Chat loads it).
   - Architecture: a short diagram or list of the browser, the app, and the BFF or DIAL Core it talks to, including the `/api` proxy and sign-in when they exist.
   - Prerequisites: the Node.js and npm versions from step 2, and anything else needed to sign in locally (a DIAL Core, an identity provider client, chat-api).
   - Quick start: install, configure (copy `.env.example` to `.env.local` for an embedded app, set `BFF_PROXY_TARGET` when the BFF is not local), start, and the URL to open, with the origin rules that apply (`localhost` against `127.0.0.1`). An embedded app also shows `npm run start:host`, to work inside the fake DIAL Chat host without a deployment.
   - Project structure: the real `src/` folders.
   - Technology stack, and the table of npm scripts from step 4.
   - Documentation links, a Deployment summary that links to the deployment guide, Troubleshooting for the failures a user hits first (port in use, the BFF unreachable, login or CSRF rejection, a lost session, a host origin mismatch for an embedded app), and Contributing (run `npm run verify` and `npm run test:e2e`, which CI runs too, naming the CI file; an embedded app also says what the fake DIAL Chat host in `e2e/host/` covers and what still needs a real DIAL Chat).
2. `docs/deployment.md`, with a table of contents and these sections. Skip a section only when the profile has no such thing, and say so in one line:
   - Deployment model: what serves the static `dist/`, where `/api` goes, and which origin the browser sees. Nothing secret is a `VITE_*` build variable.
   - Build and run: `npm ci`, `npm run build`, and how the output is served (a container, a static host, or the build layered onto the published chat-api image, which then serves the files and owns sign-in). If the app has no Dockerfile, say how it is to be served and do not invent one.
   - Environment variables: one table per group, with name, example, required or optional, and what it does. Cover every variable the app, its Vite config, and its BFF use: `VITE_DIAL_HOST_ORIGIN` and `VITE_DIAL_APP_NAME` (embedded), `BFF_PROXY_TARGET` (development), and, for DIAL Chat BFF sign-in, the chat-api variables the operator must set (`AUTH_ADDITIONAL_CALLBACK_BASE_URLS`, `AUTH_COOKIE_SECURE`, `AUTH_SESSION_SECRET`, `AUTH_CALLBACK_BASE_URL`, `CORS_ORIGIN`, `DIAL_CORE_URL`, and the provider's client id and secret). Mark which are build-time and which are runtime, and which are secrets. Link to the chat-api README for the full list.
   - Identity provider registration: the redirect URI `<app URL>/api/v1/auth/callback/<provider id>` and the post-logout URI.
   - DIAL registration for an embedded app: the DIAL Core entry for the role (`dial:applicationTypeEditorUrl`, `viewer_url` or `dial:applicationTypeViewerUrl`, or `CUSTOM_VISUALIZERS` or `APPLICATION_VISUALIZERS`), `ALLOWED_IFRAME_ORIGINS`, `ALLOW_VISUALIZER_SEND_MESSAGES`, and the `Content-Security-Policy: frame-ancestors` header.
   - Health check, if the deployment has one, and a production checklist of checkboxes that repeats the settings above.
   - Local development against a local chat-api, with the cookie and origin rules, and Troubleshooting as a symptom and cause table.
3. Every variable the docs name for the app itself is listed in `.env.example` with a placeholder and a comment. A standalone app with no variables of its own needs no `.env.example`. Every variable in `.env.example` and `vite.config.ts` appears in `docs/deployment.md`, and the reverse.
4. Patterns to follow in both files:
   - One public HTTPS origin serves the UI and `/api`. The browser never calls DIAL Core, the identity provider's token endpoint, or other backends directly.
   - Build once, configure at runtime: no secret or deployment value is a build variable, so one image is promoted across environments.
   - Group variables by how the operator treats them: required, set for this app (with the value to use), optional, and do not set (with the reason, such as `AUTH_COOKIE_SECURE=false` being local HTTP only). Say that the BFF validates its configuration at boot and fails fast, and which log line names the bad variable.
   - Give each variable an example value, never a real secret, and show how to generate secrets (`openssl rand -hex 32`).
   - State version dependencies explicitly: the minimum chat-api or kit version a feature needs, and how a deployed image is pinned (tag plus digest) so a rebuild is reproducible.
   - Describe the whole path from commit to environment: build, image, registry, promotion, and the values the target environment selects. Say what is not automated.
   - Troubleshooting entries name the symptom, the likely cause, and the fix, and link to the section that explains it.
   - Docs link to the authoritative upstream reference (the chat-api README) for what they do not own, instead of copying it.
   - Anything a feature needs from the operator is documented next to that feature and repeated once in the production checklist.
5. Keep the docs current. Any later change that adds or removes a variable, a script, a route, a stack dependency, or a deployment requirement updates `README.md` and `docs/deployment.md` in the same change. Put that rule in the README's Contributing section.

## 8. Verify

Run, in order, and fix any failure before reporting:

1. `npm run format` to normalize formatting once.
2. `npm run typecheck`
3. `npm run lint`
4. `npm test`
5. `npm run build`
6. `npm run test:e2e`. Every test passes or skips with a stated reason. If the browser could not be installed, report that instead of the result.
7. Check the docs against the app: every variable read by `vite.config.ts`, `src/`, and `.env.example` is in `docs/deployment.md`; every script in `package.json` is in the README; every relative link in both files resolves.

If the directory is not already inside a git repository, run `git init` (no commit).

## 9. Report and hand over

Report the directory, the profile and role, the installed versions of the kit, React, Vite, Tailwind, and TypeScript, the revisions of the Tailwind theme and the theme data, the README and deployment guide written in step 7, which theme source step 6b used (dial-design's recipe or the plugin's templates), the CI file written in step 3, and the check results. Then give the next steps that apply:

- `npm start` runs the dev server on http://127.0.0.1:5173.
- Embedded apps: `npm run start:host` runs the app's dev server, with hot reload, inside the fake DIAL Chat host at http://127.0.0.1:5186, without a DIAL Chat deployment. It uses ports of its own, so it can run next to `npm start` and `npm run test:e2e`. The controls beside the frame stand in for DIAL Chat: Save and Preview for an editor, the data for a viewer or visualizer, and the theme. `.env.local` is not used for the host origin while it runs. Calls to `/api` still go to the BFF the proxy names.
- CI: the workflow from step 3 runs the same checks on every pull or merge request. Make the job required before merging.
- `npm run test:e2e` runs the end-to-end tests against the production build; `npx playwright test --ui` shows each step. Add a test to `e2e/` for each user flow the app adds, with the `session` and `providers` options for the signed-out paths.
- Embedded apps: the tests run the app inside the fake DIAL Chat host, and the UI mode shows the host and its message log. Add a test to the role spec for each host interaction the app adds (a save handler, `ReadyToSave` after the model loads, the data a visualizer renders). It does not replace a check inside a real DIAL Chat before release: CSP, `ALLOWED_IFRAME_ORIGINS`, and sign-in through the identity provider are not covered.
- Restart Claude Code in the new directory and approve the `ai-dial-ui-kit` MCP server from `.mcp.json`, so build-ui and review can look up kit components.
- Run `/dial-frontend:init` in the new project to install the DIAL rules into `.claude/rules/`.
- If step 6b was skipped because GitHub was unreachable: add the themes later through the setup skill.
- DIAL Chat BFF sign-in:
  - Call the BFF through `apiFetch` and `apiJson` from `src/auth/auth-api.ts`, never through a bare `fetch`. A 401 there makes `UserProvider` check the session again, and it signs the user out only if the session is gone. Read the user and `signOut` from `useUser()`.
  - Local development needs chat-api running (`npm run start:api` in ai-dial-chat). Below, `<app origin>` is `http://127.0.0.1:5173` for a standalone app and `http://localhost:5173` for an embedded one (see the embedded items). Set these in chat-api's environment:
    - `AUTH_ADDITIONAL_CALLBACK_BASE_URLS=<app origin>`, comma-separated with any existing entries. Login, the callback, and the CSRF origin check then accept the app's origin.
    - `AUTH_COOKIE_SECURE=false`, because the dev server runs on plain HTTP.
    - With each identity provider, register `<app origin>/api/v1/auth/callback/<provider id>` as a redirect URI.
    - `BFF_PROXY_TARGET` points the dev server at another chat-api. Its operators must then add the dev origin to `AUTH_ADDITIONAL_CALLBACK_BASE_URLS` and register its redirect URI. A chat-api with secure cookies may not keep a session on the plain-HTTP dev origin, so prefer a local one.
  - Operator steps for production:
    - Serve the app on its own host, with `/api` on that host routed to the chat-api deployment. An embedded app's host must be on the same site as DIAL Chat (step 1).
    - Add the app's public URL to `AUTH_ADDITIONAL_CALLBACK_BASE_URLS`.
    - Register `<app URL>/api/v1/auth/callback/<provider id>` with each identity provider.
    - Do not set `CORS_ORIGIN` to the app: it holds one origin, and the CSRF check of DIAL Chat itself relies on it.
  - The session cookie belongs to one host, so users sign in to the app separately from DIAL Chat. An active identity-provider session makes that a redirect without a password prompt. Signing out ends the BFF session but not the provider's, as in DIAL Chat. The standalone sign-in screen then lists the providers instead of signing the user straight back in.
  - Embedded apps:
    - In development, open DIAL Chat and the app on the same host name, `localhost`: a site is the host without its port, so `localhost` and `127.0.0.1` are different sites. Set `VITE_DIAL_HOST_ORIGIN` to DIAL Chat on `localhost` (for example `http://localhost:4207`), and register the app in DIAL Core and `ALLOWED_IFRAME_ORIGINS` as `http://localhost:5173`.
    - Cookies do not keep ports apart, so in development the app shares DIAL Chat's session: it usually opens signed in, and signing out of one signs out of the other.
    - The sign-in needs a click, because a browser blocks a window that opens by itself. The window inherits the frame's sandbox. For a visualizer, DIAL Chat's sandbox allows scripts, forms, same-origin access and pop-ups. Check that the identity provider's sign-in page works there.
    - Quick App: call `reportReadyToSave` from `App` once the application model loads. `App` mounts only for a signed-in user, so it reports readiness again after each new sign-in.
- Embedded apps:
  - Copy `.env.example` to `.env.local` and set `VITE_DIAL_HOST_ORIGIN`. Viewers and visualizers also set `VITE_DIAL_APP_NAME`, which must equal the viewer title or the visualizer registry entry's `title` exactly.
  - Viewers and visualizers, if step 6b was skipped: once themes are added, copy the role's `HostThemeSync` as step 6b describes. A visualizer gets the host theme only from `useHost().layout.themeId`: its URL carries no `?theme=`.
  - Implement the save handler (`registerSaveHandler`, which also runs for Preview with no General data) and the readiness, validity, and dirty reporting for a Quick App; call `reportApplicationUpdated` when the editor changes the application by itself.
  - Without DIAL Chat BFF sign-in, the app's own sign-in is still to do: no token comes from the host.
  - Operator steps:
    - Register the app's URL in DIAL Core: `dial:applicationTypeEditorUrl` in the application type schema for a Quick App; `viewer_url` or `dial:applicationTypeViewerUrl` for a viewer; an entry in DIAL Chat's `CUSTOM_VISUALIZERS` (by MIME type) or `APPLICATION_VISUALIZERS` (per application) for a visualizer.
    - Add the app's origin to `ALLOWED_IFRAME_ORIGINS` in chat-api.
    - A visualizer that posts messages needs `ALLOW_VISUALIZER_SEND_MESSAGES` enabled.
    - Serve the app with `Content-Security-Policy: frame-ancestors <DIAL Chat origin>`.
  - If one build must serve several DIAL environments, replace the build-time `VITE_DIAL_HOST_ORIGIN` with runtime configuration.
