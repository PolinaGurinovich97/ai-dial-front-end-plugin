---
name: create-app
description: Scaffold a new AI DIAL front-end application with React, Vite, strict TypeScript, Tailwind 4 with the DIAL theme, @epam/ai-dial-ui-kit, i18next, Vitest, ESLint, Prettier, and the UI-kit MCP server. Supports a standalone app or an app embedded in DIAL Chat's iframe as a Quick App (application editor), Custom Viewer, or visualizer. Use when the user wants to start a new DIAL app, not to change an existing one.
argument-hint: '<app-name> [standalone | quick-app | viewer | visualizer]'
disable-model-invocation: true
---

# Create a DIAL front-end application

The result matches the stack of DIAL Models Garden and ai-dial-chat. All templates live in [templates/](templates/); copy them, do not retype them.

## 1. Settle the inputs

Take what `$ARGUMENTS` gives and ask only for what is missing:

- **Directory name** (kebab-case). It must not exist, or must be empty. Never write into a non-empty directory.
- **Display title**, for example "Model Garden". It is used as the page title and as the `app.name` translation.
- **Profile**: `standalone`, or embedded with a role: `quick-app` (application editor), `viewer` (Custom Viewer), or `visualizer`. Read the [embedded profile](../../profiles/embedded.md) role section for an embedded app before going on.
- **Standalone only**: the BFF URL to proxy `/api` to, if the app has a backend-for-frontend. No BFF means no proxy.

## 2. Check prerequisites

The stack requires Node.js 22.13 or later on the 22 line, or 24 or later, and npm 10.7 or later. ESLint 10 sets that floor; the kit alone needs 22.2. Check `node -v` and `npm -v`, and stop with a clear message if they are older. Network access to the npm registry and GitHub is required.

## 3. Copy the templates

From this skill's directory:

1. Copy everything in `templates/base/` into the new directory, dotfiles included, and rename `gitignore` to `.gitignore` and `gitattributes` to `.gitattributes`.
2. Embedded apps:
   - Copy `templates/embedded/` over the result. It adds `.env.example`, `src/vite-env.d.ts`, `src/host/host-config.ts` with its test, and replaces `src/main.tsx`, `src/i18n/en.json`, and `src/i18n/i18n-keys.ts`.
   - Copy the role's host bridge from `templates/embedded/roles/<role>/` (`editor` for `quick-app`, `viewer`, or `visualizer`): `HostProvider.tsx` to `src/host/HostProvider.tsx`, and its `HostProvider.spec.tsx` to `src/host/tests/HostProvider.spec.tsx`.
   - The visualizer bridge handles both registrations: `onData` for a visualizer registered by MIME type and `onGroupedData` for one registered per application. Remove the one the visualizer does not use, with its test.
   - Do not copy the `roles/` folder itself into the app.
3. Replace `__APP_TITLE__` in `index.html` and `src/i18n/en.json` with the display title.
4. Standalone app with a BFF: add a `server.proxy` entry to `vite.config.ts` that sends `/api` to `process.env.BFF_PROXY_TARGET ?? '<the BFF URL>'` with `changeOrigin: true`.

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
  5. In `src/main.tsx`, wrap the content of `I18nextProvider` in `DialThemeProvider` (imported from `./theme/DialThemeProvider`); in an embedded app it goes around `HostProvider`.

A viewer or visualizer also follows the theme id the host sends with its data. A visualizer's URL carries no `?theme=`, so this is the only way it gets the host theme. With either theme source, copy the role's `HostThemeSync.tsx` from `templates/embedded/roles/<role>/` to `src/host/HostThemeSync.tsx` and its `HostThemeSync.spec.tsx` to `src/host/tests/`, and render `<HostThemeSync />` inside `HostProvider`, before the app's content. It passes `useHost().themeId` (viewer) or `useHost().layout.themeId` (visualizer) to `useDialTheme().setMode`. Do not copy it when this step was skipped: it imports `src/theme/`. Ids the theme data does not define fall back to the light theme.

## 7. Verify

Run, in order, and fix any failure before reporting:

1. `npm run format` to normalize formatting once.
2. `npm run typecheck`
3. `npm run lint`
4. `npm test`
5. `npm run build`

If the directory is not already inside a git repository, run `git init` (no commit).

## 8. Report and hand over

Report the directory, the profile and role, the installed versions of the kit, React, Vite, Tailwind, and TypeScript, the revisions of the Tailwind theme and the theme data, which theme source step 6b used (dial-design's recipe or the plugin's templates), and the check results. Then give the next steps that apply:

- `npm start` runs the dev server on http://127.0.0.1:5173.
- Restart Claude Code in the new directory and approve the `ai-dial-ui-kit` MCP server from `.mcp.json`, so build-ui and review can look up kit components.
- Run `/dial-frontend:init` in the new project to install the DIAL rules into `.claude/rules/`.
- If step 6b was skipped because GitHub was unreachable: add the themes later through the setup skill.
- Embedded apps:
  - Copy `.env.example` to `.env.local` and set `VITE_DIAL_HOST_ORIGIN`. Viewers and visualizers also set `VITE_DIAL_APP_NAME`, which must equal the viewer title or the visualizer registry entry's `title` exactly.
  - Viewers and visualizers, if step 6b was skipped: once themes are added, copy the role's `HostThemeSync` as step 6b describes. A visualizer gets the host theme only from `useHost().layout.themeId`: its URL carries no `?theme=`.
  - Implement the save handler (`registerSaveHandler`, which also runs for Preview with no General data) and the readiness, validity, and dirty reporting for a Quick App; call `reportApplicationUpdated` when the editor changes the application by itself.
  - The app's own sign-in is still to do: no token comes from the host.
  - Operator steps:
    - Register the app's URL in DIAL Core: `dial:applicationTypeEditorUrl` in the application type schema for a Quick App; `viewer_url` or `dial:applicationTypeViewerUrl` for a viewer; an entry in DIAL Chat's `CUSTOM_VISUALIZERS` (by MIME type) or `APPLICATION_VISUALIZERS` (per application) for a visualizer.
    - Add the app's origin to `ALLOWED_IFRAME_ORIGINS` in chat-api.
    - A visualizer that posts messages needs `ALLOW_VISUALIZER_SEND_MESSAGES` enabled.
    - Serve the app with `Content-Security-Policy: frame-ancestors <DIAL Chat origin>`.
  - If one build must serve several DIAL environments, replace the build-time `VITE_DIAL_HOST_ORIGIN` with runtime configuration.
