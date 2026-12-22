# dial-frontend: Claude Code plugin for AI DIAL front-end apps

This plugin helps Claude Code build AI DIAL front-end applications on [`@epam/ai-dial-ui-kit`](https://www.npmjs.com/package/@epam/ai-dial-ui-kit). It covers new standalone apps and apps that DIAL Chat embeds in an iframe: Quick Apps (application editors), Custom Viewers, and visualizers. The stack: React 19, Vite, strict TypeScript, Tailwind 4 with the DIAL theme, i18next, Vitest, ESLint, and Prettier.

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

### The plan: design from dial-design, with a fallback here

Install both plugins for the full workflow:

```text
claude plugin marketplace add YMatviiko/dial-design-plugin
claude plugin install dial-design@dial-design
```

dial-design is optional. Each skill checks whether dial-design's `dial-design-vibecode` skill is available in the session. If it is, the design comes from dial-design; if not, this plugin uses its own fallback, so every skill also works on its own.

| What | With dial-design | Without it: the dial-frontend fallback |
| --- | --- | --- |
| Page structure for a new screen | dial-design's page patterns from the DIAL Chat 2.0 Figma files | The text patterns in [patterns/](patterns/): browse list, details drawer, editor form, settings, table, dialogs |
| Component mapping | `kit-lookup.mjs`, which reads the installed kit's manifest without MCP | The kit's MCP server (`searchEntity`, `getEntityDetails`), or the installed type declarations when the server is not registered |
| Light, dark, and system themes (create-app, setup) | dial-design's standalone-app theme recipe (`theme recipe`) | The theme templates in [skills/create-app/templates/theme/](skills/create-app/templates/theme/): the same token mechanism, `DialThemeProvider` / `useDialTheme()` API, `theme-init.js` preload, and `?theme=` parameter, with their own tests |
| Validation (build-ui, review, ui-kit-review) | dial-design's validator together with this plugin's scanner | This plugin's scanner, with each hit verified through MCP |
| Figma screens (figma) | Kept consistent with the matching dial-design pattern | Kept consistent with the matching pattern from [patterns/](patterns/) |
| HTML prototypes for designers and PMs | `dial-html-prototype` | Not available; build-ui says the plugin is needed |

Both theme sources write the same `src/theme/` folder with the same provider API. The rest of the plugin (the embedded profile, the responsive audit with `?theme=dark`, the rules) treats them the same way, and an app can move from one to the other without changing its components.

dial-frontend takes care of the engineering layer in both cases: i18n, accessibility, RTL, mobile layout, tests, and host integration.

When both plugins are installed, build DIAL app screens through `/dial-frontend:build-ui`. Claude may otherwise pick dial-design's `dial-design-vibecode` directly, and then the i18n, mobile layout, and tests steps do not run.

Where the two plugins disagree, dial-frontend's engineering rules apply:

- every string goes through i18n, including the English copy in dial-design's patterns and examples;
- icons use `stroke={DIAL_KIT_ICON_STROKE}` instead of the literal `1.5`;
- desktop patterns are adapted mobile-first;
- screenshots come from the cross-platform Playwright audit.

## What it does

| Command | Purpose |
| --- | --- |
| `/dial-frontend:create-app <name> [standalone \| quick-app \| viewer \| visualizer]` | Scaffold a new app from tested templates, install pinned dependencies, fetch the DIAL Tailwind theme, add light, dark, and system themes, optionally sign users in with the DIAL Chat BFF session, and verify typecheck, lint, tests, and build. Every app also gets Playwright end-to-end tests in Chromium, a 360px phone, and WebKit: start-up, axe accessibility, layout and touch targets in LTR and RTL, themes, the sign-in flow, and a slow or failing BFF for a standalone app; for an embedded one, the protocol against a fake DIAL Chat host built on the connector's own host classes, which `npm run start:host` also opens for hands-on work. A GitHub Actions or GitLab CI workflow runs all checks. |
| `/dial-frontend:build-ui <what to build or a Figma link>` | Build screens and components from Generation 2 kit components, verified through the UI-kit MCP server, with i18n, accessibility, RTL, and mobile/desktop layouts. It starts by writing numbered acceptance criteria from the issue, spec, or design, gives each one a test, and ends with a criteria table for the pull request description. |
| `/dial-frontend:review [PR \| base ref] [--pipeline]` | Read-only review that first traces every acceptance criterion to its code and test, and runs the new tests against the code before the change to show they would catch a regression. Then it reviews correctness, readability, architecture, security, and performance, plus DIAL gates: UI kit, i18n, accessibility, responsive parity, iframe integration, and docs. `--pipeline` produces JSON for CI. |
| `/dial-frontend:setup <what to set up>` | Run upgrades and setup in an existing app: kit upgrades, MCP registration, Tailwind and theme, i18n, and migration to the host connector. It also brings create-app's Playwright end-to-end tests, the fake DIAL Chat host with `npm run start:host`, and the CI workflow to an existing app: it adapts them to the app's paths, variables, and scripts, adds to an existing Playwright config or CI job instead of replacing it, and reports failing checks as findings about the app. |
| `/dial-frontend:figma <figma.com URL>` | Read a Figma design through the Figma MCP server, reconcile mobile and desktop frames, map them to kit components and DIAL tokens, and build with build-ui. |
| `/dial-frontend:ui-kit-review [--base \| --pr \| --diff-file \| --all]` | Find hand-rolled markup the kit already ships, legacy `Dial*` components, accessibility wiring mistakes, icon stroke, skeleton timing, and typography outside the `dial-*-text` scale. A bundled scanner lists candidates; each one is verified through MCP. |
| `/dial-frontend:i18n-strings [roots] [--base] [--locale <path>]` | Find untranslated text: JSX literals, literal `aria-label`/`title`/`placeholder`, raw `t('…')` keys, literal error and label texts, and duplicate values in `en.json`. Bundled scanner. |
| `/dial-frontend:responsive-design [url]` | Mobile-first workflow for the `mobile:`/`desktop:` variants, plus a Playwright audit of the running app: horizontal overflow, touch targets under 44px, RTL, and console errors, with screenshots. |
| `/dial-frontend:verify [what changed \| --final]` | Pick the smallest checks that prove a change (focused tests, typecheck, lint, the scanners, e2e), run the final gate (`verify`, `build`, `test:e2e`) once, and report what each result proves and what it does not: mocks, the fake host, the dev server's mock configuration. It never installs or auto-fixes anything. |
| `/dial-frontend:linus-code-review [PR or MR URL \| base ref] [1-3]` | Blunt, evidence-based review for "strict", "harsh", or "Linus-style" requests. It first asks how strict to be (essentials, strict, maximum scrutiny). Then it reviews data ownership, diff discipline, failure paths, sibling code, and the consumers a change could break, adds the review skill's DIAL gates, and tries to refute every finding before reporting it. Findings are in English, ranked BLOCKER, MAJOR, or MINOR. It publishes one GitHub review or one set of GitLab draft notes, only when asked. A project can describe its architecture and compatibility surfaces in `.claude/review-guide.md`; the skill ships a template. |
| `/dial-frontend:refactoring-audit [scope]` | Read-only audit of a React/TypeScript repository: component size and responsibility, missing hooks, misused effects, duplication, boundary leaks, dead modules, import cycles, hard-coded text, untested code, and folder structure. A bundled scanner lists candidates ranked by git churn. Each confirmed finding gets its cost, the smallest refactoring, and its safety net. The report and the steps go into the delivery plan. |
| `/dial-frontend:delivery-plan` | A local, git-excluded plan folder for this repository and its siblings: a step table, one runnable prompt per open step, upstream status, drafts of requests to other teams, parallel tracks, and the run order. Every refresh checks each claim against git, GitHub, GitLab, and npm. For page designs, it renders an app's pages in light, dark, and phone widths against a stubbed API. DIAL Chat's page set ships with the plugin; other apps keep theirs in the plan folder. It never pushes or posts without a request. |
| `/dial-frontend:init [--embedded]` | Copy the DIAL rules into the project's `.claude/rules/dial-frontend/`. |

Claude also invokes build-ui, review, setup, figma, ui-kit-review, i18n-strings, responsive-design, verify, refactoring-audit, delivery-plan, and linus-code-review on its own when a request fits them. create-app and init run only when you type them. The review skill runs the ui-kit-review and i18n-strings passes as part of its DIAL gates, and build-ui runs the scanners and the responsive audit before it reports.

figma, ui-kit-review, i18n-strings, and responsive-design are adapted from ai-dial-chat's `.claude/skills`, without the parts that depend on ai-dial-chat itself: Nx libs, chat-specific paths, and exceptions. verify, linus-code-review, refactoring-audit, and delivery-plan are adapted from the skills of the DIAL CLI welcome page, without its repository guide, its installer, and the page sets of private applications.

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
                                  figma, ui-kit-review, i18n-strings, responsive-design,
                                  verify, linus-code-review, refactoring-audit, delivery-plan
skills/create-app/templates/      base app plus embedded overlay, role bridges, the theme fallback, DIAL Chat BFF sign-in, the Playwright e2e tests with a fake DIAL Chat host, and CI workflows
skills/*/scan*.mjs, audit.mjs     bundled scanners and the responsive audit (Node, no dependencies;
                                  the audit uses the project's Playwright)
skills/*/scripts/                 refactoring-audit's scanner and delivery-plan's page renderer,
                                  with tests: node --test skills/*/scripts/tests/*.spec.mjs
rules/                            canonical rules, read by skills and copied by init
profiles/                         standalone and embedded guidance
patterns/                         page patterns, used when dial-design is not installed
```

`plugin.json` sets `version`, so installed copies update only when the version changes. Bump it with every release.

Before you change the create-app templates or the version pins, scaffold each profile (standalone, quick-app, viewer, visualizer), each also with DIAL Chat BFF sign-in, into a scratch directory and run `npm run verify && npm run build`.
