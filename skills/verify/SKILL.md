---
name: verify
description: Choose and run proportional checks for a change in a DIAL front-end application — focused tests, typecheck, lint, the format check, the final verify gate, build, Playwright end-to-end tests, the scanners and the responsive audit — and report what each result does and does not prove (application, tooling, container, browser, host). Use while implementing a slice, before reporting work as done, before a pull request, or when a review needs evidence. Runs checks only; never installs, auto-fixes or changes configuration.
argument-hint: '[what changed, or --final]'
---

# Verification

Pick the smallest checks that prove a change, run the final gate once, and say exactly what the evidence covers. A green run proves what it ran, nothing more.

## 1. Read the project before choosing

- Read `package.json`: its `scripts`, `engines`, and package manager. Never assume a script exists; use the project's names. An app from `/dial-frontend:create-app` has `typecheck`, `lint` (`--max-warnings 0`), `format:check`, `test` (Vitest), `verify` (all four, no browser), `build`, `test:e2e` (Playwright), and, when embedded, `start:host`.
- Use the Node version `engines` and CI name, the checked-in lockfile, and scripts from the repository root.
- Read the project's own instructions (`AGENTS.md`, `CLAUDE.md`, `.claude/review-guide.md`) for extra gates, such as spec validation or build prerequisites (installers in Git LFS, environment files).

## 2. During a slice: the smallest relevant checks

| Changed | Run |
| --- | --- |
| A component, hook or module | `npm test -- <file or name filter>` |
| Types, props, exports | `npm run typecheck` |
| Any source or config | `npm run lint` on the touched files when the linter allows it, otherwise `npm run lint` |
| Formatting-sensitive files | `npm run format:check` (never `--write` unless the user asked for fixes) |
| UI markup, styles, kit usage | the [ui-kit-review](../ui-kit-review/SKILL.md) scanner, then verify each candidate |
| User-visible text | the [i18n-strings](../i18n-strings/SKILL.md) scanner |
| Layout, breakpoints, RTL | the [responsive audit](../responsive-design/SKILL.md#audit-a-running-app) against the running app |
| Host bridge, routing, sign-in, a user flow | `npm run test:e2e -- <spec or grep>` |
| Scripts or skill helpers with their own tests | their test command, such as `node --test <path>` |
| OpenSpec artifacts | the project's spec validation script, if it has one |

Batch related edits before checking. Do not rerun an unchanged broad check without a new failure, a new change, or an open question.

## 3. Before reporting done: the final gate

Run once, at the end:

1. `npm run verify` (or the project's equivalent sequence).
2. `npm run build` when dependencies, styles, assets, environment variables, imports or packaging could affect the bundle. It catches what `verify` does not: missing assets, bundler-only import errors, build-time checks.
3. `npm run test:e2e` when the change touches a user flow, a host interaction, theming, or layout, and Playwright's browser is installed. New flows need a new spec in `e2e/`.

## 4. Failures

- Read the failure, fix its cause, rerun the affected checks. Do not weaken an assertion, add `skip`, or silence a lint rule to get green.
- Separate the change's regressions from failures that predate it (check on the base when unsure) and from environment limits (no browser, no network, no Git LFS objects, wrong Node).
- A review never installs, upgrades, auto-fixes, or changes configuration to make a check run. Report what is missing instead.

## 5. What the evidence proves

Say it plainly in the report:

- Unit tests mock the kit, the host, and the backend; they do not prove a live BFF, Core, container, or host frame.
- `npm run dev` and mock configuration show the mock, not production configuration.
- An embedded app's e2e run uses the fake DIAL Chat host; it proves the protocol as the fake implements it, not a deployed Chat.
- Mechanical checks do not prove complete visual, design-system, accessibility, or contrast correctness. A screenshot proves what it shows at the viewport it was taken.

## 6. Report

List every command that ran with its result (pass, fail with the first relevant error, or skipped with the reason), the reviewed commit or the uncommitted state, and what still needs a person: a visual pass, a real host, a deployment, a device. Never claim a check passed that did not run.
