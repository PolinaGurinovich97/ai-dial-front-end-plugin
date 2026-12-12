---
name: review
description: Review a diff, branch, or pull request in a DIAL front-end application across correctness, readability, architecture, security, and performance, plus DIAL-specific gates for UI-kit usage, i18n, accessibility and responsive parity, iframe host integration, and documentation accuracy. Use before merge, after implementing a change, or when asked to review code. Read-only.
argument-hint: '[PR number or URL | base ref] [--pipeline]'
context: fork
---

# DIAL front-end code review

Review every non-trivial change before it lands. Approve when the change clearly improves or preserves code health and matches project conventions. Do not block because you would have written it differently. Do block on real defects, security issues, and violations of agreed patterns.

This review is read-only: no source, dependency, or configuration changes. The only thing it creates is the temporary `.review-base` worktree used to run tests against the base, which it removes when it finishes.

## 1. Collect context

| Mode | Use when | Read |
| --- | --- | --- |
| Local | Uncommitted changes (the default) | `git status`, `git diff HEAD`, full changed files |
| Branch | A base ref is given | `git diff <base>...HEAD`, full changed files |
| Pull request | A PR number or URL is given | PR description, diff, and full changed files at the PR head (`gh pr view`, `gh pr diff`) |
| Pipeline | `--pipeline`, or running in CI | Follow [pipeline mode](references/pipeline.md) for scope and the JSON output |

Read full changed files, not only hunks. Then read the project's own instructions (`CLAUDE.md`, `AGENTS.md`, `.claude/rules/`) and apply them before the generic advice below; where they conflict, the project wins.

Determine the profile: standalone, or embedded in a DIAL host iframe (see the detection note in [conventions](../conventions/SKILL.md)).

## 2. Requirements

Check what the change was supposed to do before judging how it is written.

### Find the requirements

Look, in order, for:

1. the "Acceptance criteria" section of the PR description (the build-ui skill writes one);
2. the linked issue or ticket (`Closes #123`, a ticket key; read it with `gh issue view` or the project's tracker);
3. an OpenSpec change that the diff touches or names (`openspec/changes/<id>/`: proposal, tasks, spec scenarios);
4. a design doc, or in local mode, the request in the conversation.

If the change alters behavior and none of these exist, that is a **Required** finding in pull request and pipeline mode ("no acceptance criteria to verify against") and a **Warning** in local and branch mode. Then derive the criteria the change implies from its title, description, and code, and mark them *derived*. Derived criteria show what the change does. They cannot show that it is complete.

### Trace every criterion

Build this table and read the code for every row. A checked task box or a *Met* in the PR description is a claim, not evidence.

| Criterion | Status | Code | Test |
| --- | --- | --- | --- |
| AC-1 … | Met / Partial / Missing / Needs a person | `file:line` | spec file and `it` name, or the manual check |

- A *Missing* or *Partial* criterion is **Required**.
- A *Met* criterion without a test that proves it is **Required** when a unit or e2e test can reach the behavior. It is a **Warning** when only a person can check it (a visual detail) and the verification story names that check.
- A violated non-goal is **Required**. A change that traces to no criterion, such as unrelated refactoring or extra behavior, is a **Warning**: ask for it to be split out or added to the criteria.
- In an OpenSpec change, each task marked done is implemented and each spec scenario has a test.

### Prove the tests

A test that passes with or without the change proves nothing. Check every test cited in the table in two ways.

**Read it.** Ask whether it would fail if the criterion broke. Warning signs:
- it asserts only that something rendered, or only a snapshot;
- it asserts a mock that the test itself called;
- it mocks the unit under test, or the module that holds the behavior;
- its expected value was copied from the current output rather than from the criterion;
- `waitFor` has no assertion inside, or an assertion sits in a branch the test never reaches;
- it contains `it.skip`, `it.only`, `.todo`, or an assertion weakened in this diff.

**Run it against the base.** Run the new and changed spec files on the code from before the change. Tests that prove new or changed behavior must fail there. This does not modify the author's checkout:

```sh
base=$(git merge-base HEAD <base ref>)
git worktree add --detach .review-base "$base"   # inside the repo, so dependencies resolve from its node_modules
# copy each new or changed spec file to the same path under .review-base, then:
cd .review-base && node ../node_modules/vitest/vitest.mjs run <those spec paths>
cd .. && git worktree remove --force .review-base
```

- A test that passes on the base and is the only proof of a criterion is **Required**: "the test does not prove AC-n".
- A test that covers behavior which existed before the change may pass on the base. Say that it does.
- Skip the run when the spec only tests modules that the change adds (it fails on import, which proves nothing), when `package.json` dependencies changed, or when the base commit is not available. Record each skip and its reason in the verification story.

## 3. Review axes

### Correctness
- Matches the request, spec, or PR description: see [Requirements](#2-requirements).
- Edge cases: empty, null, boundaries, errors, cancellation, races, stale async results after unmount.
- Tests exist, assert behaviour, and would catch a regression.

### Readability and simplicity
- Specific names; shallow control flow with early returns; no dead code or noise.
- Abstractions earn their complexity. Suggest extracting a helper, hook, or component only for a concrete readability, testability, reuse, or ownership benefit.
- Comments explain why, not what.

### Architecture
- Fits the existing structure and import direction. Presentational components receive values and callbacks; routing, session, API, and host communication stay in services, hooks, or providers.
- Relative TypeScript imports are extensionless.
- Exported, reused finite sets of states use string enums where the project does.
- No unjustified new patterns; justified ones are called out.

### Security
- External input (API responses, query parameters, `postMessage` payloads) is validated at the boundary.
- No secrets, tokens, or backend credentials in client code, logs, or the bundle.
- XSS-aware rendering: no unsanitized HTML injection.
- New dependencies are necessary, maintained, and appropriately licensed.

### Performance
- No unbounded fetches or loops, missing pagination, or avoidable heavy work on render paths.
- Flag re-render concerns only with clear reasoning; memoization is for demonstrated problems.

## 4. DIAL gates

### UI kit ([policy](../../rules/ui-kit.md))
Run the [ui-kit-review](../ui-kit-review/SKILL.md) pass with the same diff scope (its scanner, then MCP verification of each candidate) and fold its verified findings into this review. When the dial-design plugin is available (`dial-design:dial-design-vibecode` skill), also load that skill and run its `validate.mjs` for the same scope: the default mode for local changes, `--mode pre-pr --base <base>` for a branch. It checks what the scanner does not: imports and props absent from the kit manifest, legacy 1.0 tokens, hand-built copies of kit components such as `CardShell`, unknown classes, and theme-breaking classes. Its errors are **Required** findings. Report a check that appears in both tools once. In summary:
- New UI uses Generation 2 kit components where one fits; no hand-rolled markup for something the kit ships (buttons, inputs, dropdowns, popups, notifications, error and caption text, spinners, skeletons, empty and error state screens). Verify with the `ai-dial-ui-kit` MCP server (`searchEntity`, `getEntityDetails`) before claiming a component exists or is missing. If MCP is unavailable, say so and lower confidence.
- No newly added legacy `Dial*` components. Existing unrelated legacy usage is reported separately.
- Colors, typography, and spacing come from theme utilities, `dial-*-text` classes, and kit tokens: no hex colors, raw font sizes, or arbitrary values without a documented reason. Conditional classes use `mergeClasses`; icons carry `DIAL_KIT_ICON_STROKE`; loading states follow the [loading-skeleton rule](../../rules/loading-skeleton.md).
- The screen works in light and dark: no `dark:` classes, fixed colours (`text-white`, `bg-[#…]`), styles picked by theme (`isDark ? …`), or logos without a dark version.

### i18n
Run the [i18n-strings](../i18n-strings/SKILL.md) scanner with `--base` set to the review base (or with no base for local changes) and verify each hit.
- Every visible string and accessible name added in the diff is translated, using the project's key convention (in DIAL apps an `I18nKey` enum member, never a literal passed to `t()`). New keys exist in the locale file and the key enum; generic labels reuse an existing key.

### Accessibility, responsive parity, and RTL ([accessibility](../../rules/accessibility.md), [responsive](../../rules/responsive.md), [RTL](../../rules/rtl.md))
- Semantic elements and accessible names; a text-labelled kit `Button` is not given a competing `aria-label`; keyboard support; visible focus; dialogs and menus restore focus; toggles expose state; hidden panels use `inert`; live regions are mounted before their text, in every early-return branch; reduced motion respected.
- A `Dropdown` whose `renderOverlay` is not plain menu items sets `overlayRole` (`Dialog` with a label, or `None`) and does not re-implement Escape or focus return; a `Spinner` has a translated `ariaLabel` or sits in `<span aria-hidden>` inside an already named element.
- Layout uses the project's `mobile:` / `desktop:` variants, mobile-first, not Tailwind defaults (`sm:`, `md:`, `lg:`) or arbitrary media queries. `phone:` / `tablet:` / `tablet-up:` appear only where the design has a distinct phone or tablet layout. JS branching uses the project's media-query hook, not `window.innerWidth`.
- Touch targets about 44×44 px on mobile; no hover-only affordances; no horizontal scroll at 360 px.
- Logical properties for direction (`ms`/`me`, `ps`/`pe`, `inset-s`/`inset-e`, `text-start`); directional icons mirror in RTL; user-authored text has `dir="auto"`; custom `ArrowLeft`/`ArrowRight` handlers swap in RTL.
- The verification story names the viewports exercised. "Desktop only" for a user-facing change is a request-changes signal. When the app can run, the [responsive audit](../responsive-design/SKILL.md#audit-a-running-app) provides the evidence.

### Embedded apps ([rules](../../rules/embedded-app.md), [profile](../../profiles/embedded.md))
- Host communication goes through `@epam/ai-dial-visualizer-connector` in one bridge module; no raw `postMessage` listeners and no legacy connector imports.
- Host origins come from configuration and are exact; no `'*'` in production paths.
- Lifecycle is truthful: `readyToSave` only after the model loads, `loggedOut` when signed out, one save result per `TRIGGER_SAVE`, validity and dirty state reported.
- The connector is destroyed on unmount. Payloads (`general`, credential results) are validated. Nothing secret crosses the frame. There is no `window.top` navigation.

### Tests ([rules](../../rules/tests.md))
- Role/name queries and `userEvent`, no `data-testid`; behaviour, not implementation; keyboard, loading, error, and cancellation paths for changed interactions; fake timers for delayed UI, and timers and mocks restored.
- Kit mocks do not prove what they stub: an `ErrorText` mock with `role="alert"`, or a stubbed `LiveRegion`, hides the real behaviour. A live-region test asserts the same node before and after the change. Skeleton timings come from `SKELETON_DELAY_MS` / `SKELETON_MIN_DURATION_MS`.

### Documentation accuracy
- READMEs and docs touched by the change describe what the code does now. Examples name only existing symbols with required props.
- Public API or configuration changes (exports, env variables, routes) update their docs in the same change.

## 5. Verification

Run the smallest set of the project's own scripts that proves the change: typecheck, lint, and tests for the touched area (read `package.json` scripts; do not assume script names). Include the run against the base from [Prove the tests](#prove-the-tests). Record every skipped check with its reason. A review without a verification story is incomplete.

## 6. Report

Start with the requirements table from section 2, including the result of the base run for each test.

Label every finding by severity so the author can prioritize:

| Label | Meaning |
| --- | --- |
| **Critical** | Blocks merge: security, data loss, broken contract, secret exposure |
| **Required** | Must fix before merge |
| **Warning** | Non-blocking risk or missing non-critical evidence |
| **Nit** | Optional style or minor preference |
| **Consider** | Worth discussing, not blocking |
| **FYI** | Context only |

Each finding gives `file:line`, the problem, why it matters, and a concrete fix. Report verified findings only: a pattern match is a candidate until you have read the code around it.

End with the verification story (what ran, results, what still needs a human check, such as a visual pass) and a verdict:

- **Approve**: no blocking issues and relevant checks are green.
- **Approve with comments**: only optional or low-risk items remain.
- **Request changes**: required issues, failing checks, a criterion that is missing, partial, or not proven by a test, or missing tests for risky behaviour.
- **Block**: security issue, data loss risk, broken public contract, or exposed secret.

Size matters: a change of about 1000 lines or more should be split, and a large refactor should not be mixed with new behaviour.
