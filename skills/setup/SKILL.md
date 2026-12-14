---
name: setup
description: Perform explicitly requested dependency, tooling, styling, i18n, MCP, or configuration setup and migrations in an existing DIAL front-end application, standalone or iframe-embedded. Examples are upgrading @epam/ai-dial-ui-kit, registering the UI-kit MCP server, adding Tailwind 4 with the DIAL theme, introducing i18n, wiring the DIAL host connector, or adding create-app's Playwright end-to-end tests, the fake DIAL Chat host (npm run start:host), and the CI workflow. Ordinary screen work uses build-ui; a brand-new app uses create-app.
argument-hint: '<what to set up or migrate>'
---

# DIAL front-end setup and migrations

Read [the UI policy](../../rules/ui-kit.md) and the profile that matches the app: [standalone](../../profiles/standalone.md) or [embedded in DIAL Chat](../../profiles/embedded.md). Read only the sections for the requested subsystem.

1. **Inspect first.** Read `package.json`, the lockfile, and the configuration and source for the requested subsystem before editing. Determine the stack actually in use (React, Vite, TypeScript, Tailwind, test runner and their versions) instead of assuming the DIAL defaults. Identify only the requested subsystem and the dependencies it really needs.

2. **Upgrades.** Preserve the selected dependency channel (release or `-dev`). Resolve and pin target versions deliberately, read the changelog or migration notes for every version crossed (the kit ships `dist/CHANGELOG.md`), and check peer dependency ranges. A development tag needs an explicit project reason.

3. **Merge configuration.** Add to existing files without replacing unrelated entries. Distinguish a missing package, a missing MCP registration, a temporary tool error, and an unsupported host capability, and report which one it is.

4. **Apply the bounded change.**
   - *UI-kit MCP*: register `ai-dial-ui-kit` in the project's `.mcp.json` pointing at `./node_modules/@epam/ai-dial-ui-kit/dist/mcp-server.cjs`, and add `@modelcontextprotocol/sdk` as a dev dependency. Tell the user to restart Claude Code or run `/mcp` so the server loads.
   - *Styling*: follow the standalone profile's styling section. For an explicitly pixel-preserving migration, apply the exception in the UI policy and record the affected styling.
   - *Light and dark themes*: first check whether the app already applies DIAL themes: a provider writing `--bg-layer-*` properties, `DialThemeProvider`, or `THEMES_CONFIG_HOST`. If not, and the dial-design plugin is available, load its `dial-design-vibecode` skill and write its theme recipe with the `theme recipe` command, then follow the printed wiring steps. Without dial-design, follow the "Without dial-design" steps of [create-app step 6b](../create-app/SKILL.md#6b-add-light-and-dark-themes): fetch `dial-themes.json`, copy `../create-app/templates/theme/`, and wire `theme-init.js` and `DialThemeProvider`. Adapt the paths when the app's entry or public folder differs, and stop and ask when `src/theme/` already holds other files. In an embedded viewer or visualizer, also follow the host theme: copy the role's `HostThemeSync` as step 6b describes when the app uses the create-app host bridge (`src/host/HostProvider.tsx` with `useHost()`); with another bridge, pass the theme id the host sends to `useDialTheme().setMode` the same way. The app's styles must import the kit stylesheet and read the DIAL variables (`--bg-layer-*`, `--text-*`); otherwise do the styling setup first. Add a Light / Dark / System `Select` to the app's settings only when asked.
   - *i18n*: unless the project already has another convention, every translation key is a member of an `I18nKey` enum in `src/i18n/i18n-keys.ts`, named in PascalCase after its path (`app.loading` → `AppLoading`). `t()`, `i18n.t()`, and `<Trans i18nKey>` take a member (`t(I18nKey.AppLoading)`), never a string literal. A new key in `en.json` gets an enum member in the same change. Keep the document `lang` and `dir` in sync with the resolved language, including RTL languages.
   - *Host connector (embedded apps)*: install `@epam/ai-dial-visualizer-connector`, replace any legacy `@epam/ai-dial-chat-visualizer-connector` / `@epam/ai-dial-shared` connector imports following the package README's migration sections, and move host communication into one bridge module as the embedded profile describes.
   - *End-to-end tests, the fake DIAL Chat host, and CI*: follow [the section below](#end-to-end-tests-the-fake-dial-chat-host-and-ci). Add only the parts the user asked for: CI alone is fine, but the fake host needs the end-to-end tests.
   - Keep a standalone app standalone: an external BFF is a boundary, not permission to create a backend. Do not add an iframe bridge to an app that is not embedded.

5. **Verify** with the project's own scripts: install, typecheck, lint, tests, and build or dev-server start when configuration changed. Check idempotence: running the same setup again must not append imports, rules, servers, or dependencies a second time.

6. **Report** concrete changes, selected versions, checks run with their results, and anything left for the user (a host restart for MCP, an operator change such as `ALLOWED_IFRAME_ORIGINS`). Continue with independent authorized work when a tool is unavailable, and say what could not be verified.

Do not modify another repository, publish packages, or install workflow tools unrelated to the request.

## End-to-end tests, the fake DIAL Chat host, and CI

This brings create-app's harness to an existing app. [create-app steps 3.4 and 3.5](../create-app/SKILL.md#3-copy-the-templates) describe what each file does and what every test covers. Copy the templates from `../create-app/templates/`; do not retype them. Then change only what ties them to create-app's layout, so the tests stay the same tests.

1. **Inspect.** Besides step 1 above, find out:
   - the profile: standalone, or embedded with its role (`editor` for a Quick App, `viewer`, or `visualizer`), from the connector the app uses and what it registers;
   - the build tool and its config file (`vite.config.ts`, `.mts`, `.js`), the element the app mounts into (`#root` in the templates), and the package manager from the lockfile;
   - the English messages file and how its keys are named, if the app has i18n;
   - whether the app already has Playwright (`playwright.config.*`, `@playwright/test`, an `e2e/` or `tests/` folder) and CI (`.github/workflows/`, `.gitlab-ci.yml`, or another system);
   - for an embedded app, the variables it reads for the trusted DIAL Chat origin and its protocol name (create-app uses `VITE_DIAL_HOST_ORIGIN` and `VITE_DIAL_APP_NAME`).

   Stop and say what is missing when:
   - the fake host is requested and the app is not built with Vite: `start:host` and the host page run on Vite. Standalone end-to-end tests still work, with the app's own build and static server in `webServer`.
   - an embedded app still uses `@epam/ai-dial-chat-visualizer-connector` or `@epam/ai-dial-shared`: the fake host runs the host half of `@epam/ai-dial-visualizer-connector`. Migrate the connector first (the *Host connector* item above), or ask.
   - an embedded app trusts a fixed DIAL Chat origin with no build-time setting: the fake host runs on an origin of its own, so the app cannot be tested in it until the origin is configurable.

2. **Copy**, as in create-app step 3.4: `templates/e2e/common/`, then `templates/e2e/standalone/`, or `templates/e2e/embedded/` without `roles/` plus the role's spec into `e2e/`. For a visualizer, remove the spec's `describe` block for the registration the app does not use.
   - Without Playwright in the app, copy `playwright.config.ts` as it is.
   - With Playwright already there, keep the app's config and its tests. Put the DIAL tests in its `testDir`, in an `e2e/dial/` folder if `e2e/` holds other tests (fix the relative imports). Add the `webServer` entries the template has and the config lacks. Add the `desktop`, `mobile`, and `webkit` projects from `e2e/support/projects.ts` only if the user agrees, and ask before changing the existing projects, servers, or `baseURL`.
   - Never overwrite an existing file of the same name: stop and ask.

3. **Adapt** the copied files to the app, and record each change for the report:
   - `features` in `e2e/support/fixtures.ts`: set each flag to what the app really has, with the reason in a comment. A flag set to false skips its tests with the reason, as in a new app.
     - `themes`: true only when the app reads `?theme=`, keeps the mode in `localStorage` under `theme`, and sets `data-theme` on `<html>`, as the create-app templates and dial-design's recipe do.
     - `hostThemeSync`: true only for a viewer or visualizer that applies the theme id in the host's data.
     - `bffSignIn`: true only with the DIAL Chat BFF session endpoints (`/api/v1/auth/me`, `/providers`, `/login/<id>`) and create-app's sign-in screens.
   - `t()` in the same file: point it at the app's English messages file. Where the app's keys differ from `auth.*` and `I18nKey.HostMisconfiguredTitle`, use the app's keys. Without i18n, replace the `t(...)` lookups in the copied specs with the app's English text. If the app has no matching screen, remove that test and say so.
   - `#root > *` in the specs and `e2e/support/embedded-tests.ts`: use the app's mount element if it differs.
   - `playwright.config.ts`: use the app's own build and static-server commands when `npx vite build` and `vite preview` do not fit. For an embedded app, put the app's own variable names in `webServer.env`, and the same in `e2e/host/start.mjs`, which also names the Vite config file.
   - Ports 5183 to 5186 (`e2e/support/servers.ts`, `e2e/support/host-servers.ts`): change them only when the app or its tools already use one.
   - Keep the role specs' protocol checks as they are. If one fails because the app sends what DIAL Chat would reject, that is a finding, not something to adapt.

4. **Wire the project**, merging into the existing files:
   - `.gitignore`, `.prettierignore`, and the ESLint ignores: `dist-e2e/`, `test-results/`, `playwright-report/`. ESLint also needs browser globals for `e2e/host/**/*.ts`, as in `../create-app/templates/base/eslint.config.mjs`.
   - TypeScript: `e2e/` and `playwright.config.ts` are type-checked with Node types. Add them to `include` in a single `tsconfig.json`, or to the Node-side config when the app splits its configs (`tsconfig.node.json`), or add an `e2e/tsconfig.json` and make the typecheck script run it too.
   - The unit-test runner must not pick up `e2e/**/*.spec.ts`: check Vitest `include` and `exclude`, or Jest `testPathIgnorePatterns`.
   - `package.json`: `"test:e2e": "playwright test"`, kept out of `verify` or the app's equivalent, which must run without a browser. An embedded app also gets `"start:host": "node e2e/host/start.mjs <role>"`.
   - Dev dependencies, with exact versions and the app's package manager: `@playwright/test` and `@axe-core/playwright`. Then run `npx playwright install chromium webkit`; if the download fails, go on and list it for the user.

5. **CI.** Choose GitHub Actions or GitLab CI as create-app step 1 does, unless the repository already uses one.
   - No CI yet: copy the template as in create-app step 3.5, then adapt it. Take the default branch from `git symbolic-ref refs/remotes/origin/HEAD` and the Node version from `engines` or `.nvmrc`. Use the scripts the app has in place of `verify` and `build` (its typecheck, lint, unit tests, and build). With another package manager, change the install command and cache (`pnpm install --frozen-lockfile`, `yarn install --immutable`).
   - CI already there: do not add a second workflow. Add the steps the existing job lacks (install the browsers, run `test:e2e`, keep the Playwright report of a failed run for a week) to the job that builds the app. Add a job of their own instead when that job cannot run browsers (another image, a matrix). Leave the other jobs as they are.
   - Another CI system: show the steps to add, and do not write its file.

6. **Verify.** Run the checks from step 5 above, then `test:e2e`. For an embedded app, also start `start:host` briefly: both servers start and the fake host shows the app. Then stop it.
   - Fix failures of the harness itself: a wrong path, port, variable, or feature flag.
   - A failed check on the app (axe violations, overflow, touch targets under 44px, console errors, a message DIAL Chat would reject) is a finding about the existing app. Do not loosen, skip, or `fixme` the check, and do not change the app to pass it in the same change. List each one with its test and cause, and ask whether to fix them.
   - Update the app's README: the new scripts, the CI file, and, for an embedded app, what the fake host covers and what still needs a real DIAL Chat (create-app step 7, Quick start and Contributing).
