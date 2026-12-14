# dial-frontend checklist

A step-by-step checklist for working with the plugin, from installation to a pull request. See [README.md](README.md) for what each command does.

## One-time setup

- [ ] Node.js 22.13 or later on the 22 line, or 24 or later, and npm 10.7 or later (`node -v`, `npm -v`)
- [ ] Network access to the npm registry and GitHub
- [ ] The plugin is installed:
  ```text
  /plugin marketplace add <git URL of this repository>
  /plugin install dial-frontend@dial-frontend-plugins
  ```
- [ ] Optional: the [dial-design](https://github.com/YMatviiko/dial-design-plugin) plugin is installed (Figma-based page patterns, its theme recipe, validator, HTML prototypes). Without it, dial-frontend uses its own patterns and theme templates. With both installed, build screens through `/dial-frontend:build-ui`.
- [ ] For Figma designs: the Figma MCP server is connected
- [ ] For the responsive audit: Playwright is in the project and a browser is installed (`npx playwright install chromium`, or an installed Chrome or Edge)

## New app

- [ ] Pick the type: `standalone`, `quick-app`, `viewer`, or `visualizer`
- [ ] Run `/dial-frontend:create-app <name> <type>`
- [ ] typecheck, lint, tests, and build pass (create-app runs them itself)
- [ ] `npm run test:e2e` passes (create-app runs it once Chromium is installed); an embedded app runs it against the fake DIAL Chat host
- [ ] The CI workflow (`.github/workflows/ci.yml` or `.gitlab-ci.yml`) is committed and required before merging
- [ ] `.mcp.json` registers `ai-dial-ui-kit`; restart Claude Code or run `/mcp`
- [ ] Run `/dial-frontend:init` (add `--embedded` for apps inside DIAL Chat's iframe) and commit the rules

## Existing app

- [ ] Register the kit MCP server: `/dial-frontend:setup register the ui-kit MCP server`, then restart Claude Code or run `/mcp`
- [ ] Run `/dial-frontend:init [--embedded]` and commit `.claude/rules/dial-frontend/`
- [ ] If needed: upgrade the kit, set up Tailwind, the theme, and i18n with `/dial-frontend:setup`
- [ ] Add the end-to-end tests and CI: `/dial-frontend:setup add the e2e tests, the fake DIAL Chat host, and CI` (an embedded app migrates to `@epam/ai-dial-visualizer-connector` first)
- [ ] `npm run test:e2e` runs; each failing check on the app is fixed or tracked, not skipped
- [ ] Embedded app: `npm run start:host` opens the app inside the fake DIAL Chat host
- [ ] The CI job runs the end-to-end tests and is required before merging

## Building a screen

- [ ] Acceptance criteria are written as `AC-1`, `AC-2`, … from the issue, spec, or design, and assumed criteria are confirmed
- [ ] Build with `/dial-frontend:build-ui <description>` or `/dial-frontend:figma <URL>`
- [ ] Generation 2 kit components are used: no hand-rolled buttons, inputs, dropdowns, etc., and no new legacy `Dial*` components
- [ ] Every visible string and `aria-label` goes through i18n (`I18nKey`); new keys are in `en.json`
- [ ] Colors, typography, and spacing come from tokens: no hex colors, no `dark:` classes, `dial-*-text` for text
- [ ] Icons use `stroke={DIAL_KIT_ICON_STROKE}`
- [ ] Layout is mobile-first with the `mobile:`/`desktop:` variants
- [ ] RTL: logical properties (`ms-`/`me-`, `start`/`end`)
- [ ] States follow loading → error → empty → content; skeletons come from the kit
- [ ] The screen works in light and dark themes
- [ ] Tests are written (Vitest and Testing Library), and every acceptance criterion has a test that fails when the criterion breaks

## Before a pull request

- [ ] `/dial-frontend:ui-kit-review`: no markup left that the kit already ships
- [ ] `/dial-frontend:i18n-strings`: no untranslated text
- [ ] `/dial-frontend:responsive-design <url>`: no horizontal overflow, touch targets of 44px or more, RTL is correct, no console errors
- [ ] The PR description has an "Acceptance criteria" table: criterion, status, code, proof
- [ ] `/dial-frontend:review`: every criterion is met and proven by a test that fails on the base, and all **Critical** and **Required** findings are fixed
- [ ] `npm run verify && npm run build` pass
- [ ] `npm run test:e2e` passes, and new user flows (and, in an embedded app, new host interactions) have a test in `e2e/`
- [ ] New screens and states are checked with `expectAccessible` and `expectFitsViewport` (both themes, LTR and RTL)

## Checking a finished app against the spec and the designs

- [ ] Gather the inputs: the ticket or spec (a thin one is enough), the designs if there are any: Figma links (the Figma MCP server is connected), images, or an HTML prototype, the app URL, and a signed-in Playwright storage state if screens sit behind sign-in
- [ ] Say which account and data may be changed; otherwise flows that change data are only checked up to the last step that changes nothing
- [ ] Run `/dial-frontend:verify <spec or ticket> <figma links> <app URL>`; an embedded app runs in the fake host (`npm run start:host`)
- [ ] Confirm the acceptance criteria and the screen list it proposes, and answer its questions about assumed criteria
- [ ] Every criterion is *Met* with a test or a walk-through as proof, or its status says why not
- [ ] Every *Defect* is fixed or tracked; requirement questions go to the product owner and design questions to the designer, and the confirmed criteria are added to the story
- [ ] Criteria proven only by a walk-through get an e2e test
- [ ] An embedded app is also checked once inside a real DIAL Chat

## After a plugin update

- [ ] Rerun `/dial-frontend:init`, review the rule differences, and commit them
