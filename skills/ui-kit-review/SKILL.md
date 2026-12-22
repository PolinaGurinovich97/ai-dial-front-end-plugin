---
name: ui-kit-review
description: Review a diff, pull request, or whole application for @epam/ai-dial-ui-kit adoption — hand-rolled markup the kit already provides (ErrorText, CaptionText, StateScreen, Notification, Dropdown, Spinner, Skeleton, …), legacy Dial* components, ErrorText/CaptionText accessibility wiring, icon stroke, loading skeleton timing, and typography outside the kit dial-*-text scale (raw Tailwind sizes, font CSS, unknown classes). Use when reviewing changes for UI-kit usage, or as the UI-kit pass of the review skill. Read-only.
argument-hint: '[--base <ref> | --pr <n> | --diff-file <path> | --all]'
---

# UI kit review

Find the places where code re-implements something `@epam/ai-dial-ui-kit` already ships, or uses the kit in a way the installed version no longer supports. Report verified findings only: a scanner hit is a candidate, not a finding.

Adapted from ai-dial-chat's `ui-kit-review` skill.

The dial-design plugin's validator (`dial-design-vibecode` → `validate.mjs`) is complementary. It checks imports and props against the kit manifest, legacy 1.0 tokens, hand-built copies of kit components, unknown classes, and theme-breaking classes. This scanner covers accessibility wiring, loading skeletons, typography, raw controls, and icon stroke. When dial-design is installed, run both and report each problem once.

## Inputs

| Mode         | Diff source                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------- |
| Local        | uncommitted changes plus untracked files (the default)                                            |
| Branch       | the branch against its base: `--base <ref>` (committed changes only)                              |
| Pull request | only when the user gives a PR number or URL: `--pr <n>` (uses the `gh` CLI)                       |
| Saved patch  | a GitLab merge request or any other unified diff: `--diff-file <path>` (`-` reads stdin)          |
| Whole app    | an audit of all code, not a change: `--all` (every tracked line at `HEAD`; commit or stash first) |

For a GitLab merge request, save its diff first: `glab mr diff <iid> > <scratch>/mr.patch`, or `git diff --unified=0 <base_sha>...<head_sha>` with the merge request's `diff_refs` in a checkout that has both commits. Pass it with `--diff-file`. Record the reviewed head SHA and base, and account for files the patch leaves out (GitLab collapses diffs that are too large).

Review comments on GitHub or GitLab are written in English and posted only when the user explicitly asks; otherwise the report goes to the chat.

## Workflow

1. **Collect candidates.** From the repository root, run the scanner that sits next to this file:

   ```sh
   node "${CLAUDE_SKILL_DIR}/scan-diff.mjs" [--base <ref> | --pr <n> | --diff-file <path> | --all] [--exempt-typography <regex>]
   ```

   It reads added lines in `.ts`, `.tsx`, `.css`, and `.scss` files under any `src/` directory. It groups hits by signal (tables below) and flags any `dial-*-text` class that the installed kit CSS does not define. It never decides anything. When it prints "No added … lines to scan", the run covered no source: say so rather than report a clean result. Pass `--exempt-typography` for paths the project has documented as typography exceptions.

2. **Pin the kit version.** Read `@epam/ai-dial-ui-kit` in `package.json` and skim the matching section of `node_modules/@epam/ai-dial-ui-kit/dist/CHANGELOG.md` for behaviour the diff relies on (a dev version `x.y.z-dev.N` maps to release `x.y.z`). The `ai-dial-ui-kit` MCP server reads its component manifest once, at start: after a kit upgrade in the same session, reconnect it (`/mcp`) before trusting a "not found".

3. **Verify every candidate.** Read the surrounding code, then confirm the replacement with the `ai-dial-ui-kit` MCP tools (`searchEntity`, `getEntityDetails`); do not grep the kit's bundle. A replacement counts only when the kit component keeps the behaviour, the theming, and the accessibility semantics of the hand-rolled code. If it cannot, it is a kit gap, not a finding. Without MCP access, say so and mark findings as unverified.

4. **Report** in the format below.

## Signals and what to check

| Signal                      | Usually means                                                        | Before flagging, check |
| --------------------------- | -------------------------------------------------------------------- | ---------------------- |
| `error-text-markup`         | `dial-tiny-text text-error` span/p → `ErrorText`                     | 14px+ screen-level messages (`dial-small-text`) are not field errors; consider `ErrorMessageNotification` instead |
| `caption-text-markup`       | `dial-tiny-text text-secondary` → `CaptionText`                      | `CaptionText` merges classes; a prop that replaced them changes behaviour |
| `error-text-wiring`         | `ErrorText`/`CaptionText` has **no live-region role** since kit 0.16 | field error: `id` + the control's `aria-describedby` + `aria-invalid` (2.0 `Input`/`Textarea`/`Select` do it through their own `error`/`caption`/`ariaDescribedBy`); submit failure: `announce={LiveRegionPoliteness.Assertive}`. The scanner skips a tag that carries `announce` |
| `live-region`               | `role="alert"`/`aria-live` added                                     | it must be mounted **before** its text appears; a region rendered together with the message is not read reliably. Check every early-return branch (loading → error must keep the same node) and whether it sits inside an error boundary, which remounts its children |
| `dropdown-overlay-role`     | `renderOverlay` with no `overlayRole` nearby                         | the overlay is `role="menu"` by default; free-form content, or menu rows plus a button footer → `DropdownOverlayRole.Dialog` + `overlayAriaLabel`; content with its own role (a `dialog` card, a `tree`) → `None`. Pure menu-item overlays are fine |
| `spinner-name`              | `<Spinner>` with no `ariaLabel` or `aria-hidden`                     | it announces English "Loading"; inside an element that already names the state wrap it in `<span aria-hidden>`, otherwise pass a translated `ariaLabel` |
| `alert-role-assumption`     | a test queries `getByRole('alert')`                                  | if it targets an `ErrorText`, it passes only through a kit mock; the real component has no role |
| `legacy-dial-component`     | 1.0 `Dial*` component                                                | MCP "Use instead"; `DialPagination`, `DialFileName`, `DialInputPopup` and the file-manager package have no 2.0 replacement |
| `raw-control`               | raw `<button>`/`<select>`/`<textarea>`/checkbox/radio/`<mark>`       | underline link → `LinkButton`; styled button → `Button`/`IconButton`; deliberately unstyled rows, drop targets and full-row overlays are fine; search matches → `Highlight`; an on/off `aria-pressed` chip → `ToggleChip` |
| `hand-rolled-popover`       | `document`/`window` `pointerdown`/`keydown` listeners                | `Dropdown` with `renderOverlay` gives positioning, collision, outside press, Escape and focus return; a non-menu panel takes `overlayRole`; selection-anchored UI cannot use it |
| `state-screen-layout`       | centred icon + heading + text + button                               | `StateScreen` renders an `h1` in a `section`, so it is only for a whole screen; inside a panel use `ErrorMessageNotification` or `NoDataContent` |
| `notification-markup`       | sunken rounded box with an alert glyph                               | `Notification` / `*MessageNotification`; warning and error variants default to `role="alert"`, so pass `role="status"` for state that must not interrupt; a neutral sunken banner → `surface={NotificationSurface.Neutral}` |
| `hand-rolled-table`         | native `<table>`, `aria-sort` or an ARIA table/grid role             | `Grid` when the table sorts, filters, selects or shows an empty state; a small static read-only table may stay native |
| `widget-role`               | custom tabs, tooltip, switch, progress, dialog, menu                 | the matching kit component, unless the role describes content the kit does not draw |
| `inline-width-bar`          | track/fill bar                                                       | `ProgressBar`; a capacity or quota gauge → `role={ProgressBarRole.Meter}` |
| `loading-placeholder`       | `animate-spin` / `animate-pulse`                                     | `Spinner` / `Skeleton` |
| `hand-rolled-loading-timer` | `setTimeout` within a few lines of `isLoading`/`skeleton` state      | `useSkeletonTiming` owns the show delay and minimum display time (see the [loading-skeleton rule](../../rules/loading-skeleton.md)); a timer unrelated to showing the loading state (debounce, toast dismissal) is fine. A `Suspense` fallback unmounts on chunk load, so the minimum display time never applies there |
| `hardcoded-skeleton-timing` | a spec advances fake timers by a literal number near skeleton code   | import `SKELETON_DELAY_MS` / `SKELETON_MIN_DURATION_MS` from the kit; the spec should assert on roles and accessible names, not on the kit's DOM structure |
| `icon-stroke`               | Tabler icon without `stroke={DIAL_KIT_ICON_STROKE}`                  | filled glyphs and 48px+ empty-state art are exempt; multi-line JSX is not scanned, so read the props |
| `unknown-typography`        | a `dial-*-text` class the kit CSS lacks; it renders unstyled         | look the name up with `getEntityDetails("typography")` |

## Typography: the kit scale only

Every font size, weight, line height, and letter spacing comes from a kit `dial-*-text` class. Look the name up with `getEntityDetails("typography")`; never write one from memory.

| Signal                     | Flags | Fix / exemption |
| -------------------------- | ----- | --------------- |
| `custom-typography-class`  | `text-xs`…`text-9xl`, `text-[13px]`, `font-semibold`/`font-bold`/…, `font-mono`/`font-serif`/`font-sans`, `leading-*`, `tracking-*` in TS/TSX | the matching `dial-*-text` class (`font-mono` → `dial-code-text`); a raw utility carries no line height from the scale. Colour and alignment `text-*` utilities pass |
| `custom-typography-style`  | `fontSize` / `lineHeight` / `fontWeight` / `fontFamily` / `letterSpacing` with a value | a class instead |
| `custom-typography-css`    | `font-size`, `line-height`, `font-weight`, `font-family`, `letter-spacing`, `font` declared in `.scss`/`.css` | move it to a class; only `em`-relative sizing of a `::before`/`::after` glyph may stay, with a comment saying why. Document defaults in the app's base stylesheet (body font size, font family) are expected |
| `redefined-kit-typography` | a local `.dial-*-text { … }` rule | delete it: it shadows the kit and drifts on the next upgrade; a missing step is a gap to raise in the kit |
| `typography-important`     | `!important` on a typography property | delete it: it silently beats the class the caller passed |
| `lead-text-double-case`    | `uppercase`, `tracking-*` or `.toUpperCase()` next to a `*-lead-*` class | drop them: `*-lead-*` classes uppercase and track themselves, and a pre-uppercased string is spelled out by screen readers |

Declarations that read `var(--…)` are skipped by the scanner.

Also look, without a scanner signal, for:

- a hard-coded English string passed to a kit prop: it goes through `t()`;
- a code comment that justifies avoiding a kit component with behaviour the installed kit no longer has;
- the same helper copied into several places that the kit or a shared package already provides.

## Known kit gaps — report as gaps, not as defects

Confirm each still holds in the installed version before repeating it.

- `Notification`'s own close button has a fixed English name; pass your own translated `CloseButton` instead of `closable`.
- `MarkdownEditor` takes no `aria-describedby`/`aria-invalid`; bridge the association yourself (ai-dial-chat uses `useControlErrorAssociation` from `@epam/ai-dial-chat-shared`). `Calendar` takes `ariaDescribedBy` since kit 0.16.

## Project exceptions

A project may document deliberate deviations (for example a hero numeral larger than the biggest kit step) in its `CLAUDE.md` or `.claude/rules/`. Skip those in the report and pass their paths with `--exempt-typography`. Do not invent exceptions.

## Report format

Group verified findings by severity, most severe first:

- **Must fix**: accessibility regressions (an error nobody announces or links), a `dial-*-text` class that does not exist, custom typography outside the kit scale, a legacy component with a drop-in 2.0 replacement.
- **Should fix**: a hand-rolled loading timer, a hard-coded skeleton timing in a spec, hand-rolled markup with a kit component that preserves behaviour.
- **Kit gap**: what the kit would need; suggest raising it in the kit repository.

Each finding: `path:line`, what is hand-rolled or wrong, the kit replacement with the props that matter, and anything that changes visually. End with the candidates you rejected and why, one line each, so the author can see they were considered.
