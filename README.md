# dial-frontend: Claude Code plugin for AI DIAL front-end apps

This plugin helps Claude Code build AI DIAL front-end applications on [`@epam/ai-dial-ui-kit`](https://www.npmjs.com/package/@epam/ai-dial-ui-kit). It covers new standalone apps and apps that DIAL Chat embeds in an iframe: Quick Apps (application editors), Custom Viewers, and visualizers. The stack and conventions match DIAL Models Garden and ai-dial-chat: React 19, Vite, strict TypeScript, Tailwind 4 with the DIAL theme, i18next, Vitest, ESLint, and Prettier.

## Install

```text
/plugin marketplace add <git URL of this repository>
/plugin install dial-frontend@dial-frontend-plugins
```

GitHub repositories can use the `owner/repo` shorthand. For GitLab or a private repository, use the full clone URL. Claude Code then authenticates with your existing git credentials. To share the plugin through a project, add the marketplace and the plugin to the project's `.claude/settings.json` (`extraKnownMarketplaces`, `enabledPlugins`).

For a step-by-step walkthrough from installation to a pull request, see [CHECKLIST.md](CHECKLIST.md).

## Works with dial-design

The designers' plugin, [dial-design](https://github.com/YMatviiko/dial-design-plugin), and this one split the work:

| dial-design: the visual layer | dial-frontend: the engineering layer |
| --- | --- |
| DIAL page patterns from the DIAL Chat 2.0 Figma files | New apps: standalone, or embedded in DIAL Chat's iframe |
| Component mapping without MCP (`kit-lookup.mjs`) | i18n, accessibility, RTL, mobile and desktop layout |
| Light, dark, and system themes, including the standalone-app recipe | Tests, iframe host integration, setup and migrations |
| A validator against the installed kit manifest | Code review, the kit and i18n scanners, the responsive audit |
| HTML prototypes for designers and PMs | Rules installed into the project |

Install both for the full workflow:

```text
claude plugin marketplace add YMatviiko/dial-design-plugin
claude plugin install dial-design@dial-design
```

When dial-design is present:

- **build-ui** hands the page pattern and component mapping to `dial-design-vibecode` and runs its validator, then adds i18n, accessibility, RTL, mobile layout, and tests.
- **create-app** and **setup** write its light/dark theme recipe. In embedded apps, the recipe applies DIAL Chat's `?theme=` parameter automatically.
- **review** and **ui-kit-review** run its validator next to the plugin's own scanner.
- **figma** keeps a screen consistent with the matching pattern.

Without dial-design, every skill works on its own: kit lookups go through the kit's MCP server, and new apps start with the kit's light fallback colours.

Where the two plugins disagree, dial-frontend's engineering rules apply:

- every string goes through i18n, including the English copy in dial-design's patterns and examples;
- icons use `stroke={DIAL_KIT_ICON_STROKE}` instead of the literal `1.5`;
- desktop patterns are adapted mobile-first;
- screenshots come from the cross-platform Playwright audit.

## What it does

| Command | Purpose |
| --- | --- |
| `/dial-frontend:create-app <name> [standalone \| quick-app \| viewer \| visualizer]` | Scaffold a new app from tested templates, install pinned dependencies, fetch the DIAL Tailwind theme, and verify typecheck, lint, tests, and build. |
| `/dial-frontend:build-ui <what to build or a Figma link>` | Build screens and components from Generation 2 kit components, verified through the UI-kit MCP server, with i18n, accessibility, RTL, and mobile/desktop layouts. |
| `/dial-frontend:review [PR \| base ref] [--pipeline]` | Read-only review across correctness, readability, architecture, security, and performance, plus DIAL gates: UI kit, i18n, accessibility, responsive parity, iframe integration, and docs. `--pipeline` produces JSON for CI. |
| `/dial-frontend:setup <what to set up>` | Run upgrades and setup in an existing app: kit upgrades, MCP registration, Tailwind and theme, i18n, and migration to the host connector. |
| `/dial-frontend:figma <figma.com URL>` | Read a Figma design through the Figma MCP server, reconcile mobile and desktop frames, map them to kit components and DIAL tokens, and build with build-ui. |
| `/dial-frontend:ui-kit-review [--base \| --pr \| --all]` | Find hand-rolled markup the kit already ships, legacy `Dial*` components, accessibility wiring mistakes, icon stroke, skeleton timing, and typography outside the `dial-*-text` scale. A bundled scanner lists candidates; each one is verified through MCP. |
| `/dial-frontend:i18n-strings [roots] [--base] [--locale <path>]` | Find untranslated text: JSX literals, literal `aria-label`/`title`/`placeholder`, raw `t('…')` keys, literal error and label texts, and duplicate values in `en.json`. Bundled scanner. |
| `/dial-frontend:responsive-design [url]` | Mobile-first workflow for the `mobile:`/`desktop:` variants, plus a Playwright audit of the running app: horizontal overflow, touch targets under 44px, RTL, and console errors, with screenshots. |
| `/dial-frontend:init [--embedded]` | Copy the DIAL rules into the project's `.claude/rules/dial-frontend/`. |

Claude also invokes build-ui, review, setup, figma, ui-kit-review, i18n-strings, and responsive-design on its own when a request fits them. create-app and init run only when you type them. The review skill runs the ui-kit-review and i18n-strings passes as part of its DIAL gates, and build-ui runs the scanners and the responsive audit before it reports.

figma, ui-kit-review, i18n-strings, and responsive-design are adapted from ai-dial-chat's `.claude/skills`, without the parts that depend on ai-dial-chat itself: Nx libs, chat-specific paths, and exceptions.

## Rules

The rules live in [rules/](rules/). Several are adapted from ai-dial-chat's `.claude/rules`.

| Rule | Covers |
| --- | --- |
| [typescript.md](rules/typescript.md) | Types, async code, prop passthrough, file and component naming, `onEvent`/`handleEvent`, boolean names, i18n keys and shared strings |
| [ui-kit.md](rules/ui-kit.md) | Kit discovery and Generation 2 components, tokens and typography, `mergeClasses`, canonical Tailwind v4 classes, icon stroke and border widths, kit upgrades |
| [accessibility.md](rules/accessibility.md) | WCAG 2.2 AAA names, state, `inert`, `Dropdown` overlay roles, `LiveRegion` announcements, focus, contrast, target size |
| [responsive.md](rules/responsive.md) | Mobile-first `mobile:`/`desktop:` layout, the `phone:`/`tablet:`/`tablet-up:` variants for designs with distinct phone or tablet frames, breakpoints by iframe width in embedded apps, and the checks |
| [rtl.md](rules/rtl.md) | Logical properties, icon mirroring, RTL locales |
| [loading-skeleton.md](rules/loading-skeleton.md) | Built-in `Grid` and `Dropdown` loading, kit skeletons, `useSkeletonTiming` and the loading → error → empty → content order, Suspense fallbacks, layout stability |
| [search-results-highlight.md](rules/search-results-highlight.md) | The kit `Highlight` for search matches |
| [tests.md](rules/tests.md) | Vitest and Testing Library: naming, query order, fake timers, kit mocks, live-region assertions |
| [embedded-app.md](rules/embedded-app.md) | Apps rendered inside DIAL Chat's iframe (installed with `init --embedded`) |

Claude Code plugins cannot ship path-scoped rules directly, so the plugin delivers them in two ways:

- **Automatically**: the background `conventions` skill activates for `src/**` TypeScript and style files and points Claude at the matching rule files. Claude decides when to load a skill, so this is not guaranteed on every edit.
- **Guaranteed**: `/dial-frontend:init` copies the rules into the project's `.claude/rules/dial-frontend/`, where Claude Code always loads them for matching files. Commit them, so teammates without the plugin get them too. Rerun init after a plugin update. It shows differences before overwriting local edits.

## UI-kit MCP server

The build-ui and review skills look up kit components through the MCP server that ships inside `@epam/ai-dial-ui-kit`. It is registered per project in `.mcp.json`, as the kit documents. create-app adds it, and the setup skill adds it to existing apps. The plugin does not register it globally, for two reasons: projects without the kit would show a failing server, and projects that already register it would get a duplicate.

## Embedded apps

The [embedded profile](profiles/embedded.md) documents DIAL Chat's iframe contracts as implemented. Each role has its own `@epam/ai-dial-visualizer-connector` API:

- Quick App: `AppsEditorClient` with `readyToInteract`, `readyToSave`, `TRIGGER_SAVE`, validity, and dirty state.
- Custom Viewer: `ChatVisualizerConnector`, with the namespace equal to the viewer title.
- Visualizer: `ChatVisualizerConnector`, with `onData` for a MIME-type visualizer in the attachment canvas or `onGroupedData` for an application visualizer inline in a message.

The profile also covers host-origin configuration, `ALLOWED_IFRAME_ORIGINS`, `frame-ancestors`, and sign-in inside the iframe. The create-app templates include a `HostProvider` for each role (editor, viewer, visualizer), each with its tests.

## Develop the plugin

```sh
claude --plugin-dir .            # load this checkout for one session
claude plugin validate . --strict
```

In a running session, `/reload-plugins` picks up edits.

Layout:

```text
.claude-plugin/plugin.json        manifest (only manifests live here)
.claude-plugin/marketplace.json   single-plugin marketplace, source "./"
skills/<name>/SKILL.md            create-app, build-ui, review, setup, init, conventions,
                                  figma, ui-kit-review, i18n-strings, responsive-design
skills/create-app/templates/      base app plus embedded overlay and role bridges
skills/*/scan*.mjs, audit.mjs     bundled scanners and the responsive audit (Node, no dependencies;
                                  the audit uses the project's Playwright)
rules/                            canonical rules, read by skills and copied by init
profiles/                         standalone and embedded guidance
```

`plugin.json` sets `version`, so installed copies update only when the version changes. Bump it with every release.

Before you change the create-app templates or the version pins, scaffold each profile (standalone, quick-app, viewer, visualizer) into a scratch directory and run `npm run verify && npm run build`.
