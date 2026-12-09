---
name: setup
description: Perform explicitly requested dependency, tooling, styling, i18n, MCP, or configuration setup and migrations in an existing DIAL front-end application, standalone or iframe-embedded. Examples are upgrading @epam/ai-dial-ui-kit, registering the UI-kit MCP server, adding Tailwind 4 with the DIAL theme, introducing i18n, or wiring the DIAL host connector. Ordinary screen work uses build-ui; a brand-new app uses create-app.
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
   - Keep a standalone app standalone: an external BFF is a boundary, not permission to create a backend. Do not add an iframe bridge to an app that is not embedded.

5. **Verify** with the project's own scripts: install, typecheck, lint, tests, and build or dev-server start when configuration changed. Check idempotence: running the same setup again must not append imports, rules, servers, or dependencies a second time.

6. **Report** concrete changes, selected versions, checks run with their results, and anything left for the user (a host restart for MCP, an operator change such as `ALLOWED_IFRAME_ORIGINS`). Continue with independent authorized work when a tool is unavailable, and say what could not be verified.

Do not modify another repository, publish packages, or install workflow tools unrelated to the request.
