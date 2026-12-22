---
name: refactoring-audit
description: Audit a React/TypeScript repository for refactoring needs and turn the confirmed findings into a delivery plan. It scores component size and responsibility, component extraction, code reuse and duplication, logic that belongs in custom hooks, state and effect misuse, boundary violations, i18n and test gaps, and the folder structure, with evidence per finding. Use for "refactoring audit", "audit the codebase", "what would you refactor", "find the problems in this repository", "make a refactoring plan", "technical debt review", or the same requests in another language. It is read-only, writes only into the local plan folder and hands the plan itself to delivery-plan.
argument-hint: '[scope: folder or feature] [--since <git date>]'
---

# Refactoring audit

A refactoring audit answers three questions about a repository, with evidence: what hurts, why it hurts, and in which order to fix it. The deliverable is an audit report in the local plan folder plus delivery-plan steps and prompts, never a code change.

Read [the React heuristics](references/react-heuristics.md) before judging any candidate and [the report template](references/report-template.md) before writing. The plan that follows the audit is owned by the [delivery-plan](../delivery-plan/SKILL.md) skill; this skill produces its input. In a DIAL application, the plugin's [rules](../../rules/) are repository rules too: read the ones `/dial-frontend:init` copied into `.claude/rules/dial-frontend/`, or the plugin's copies when the project has none.

## Ground rules

- **Read-only.** Do not edit, move or format source. Fixes come later, one plan step each, under the user's explicit request.
- **Local only.** The report lives in the plan folder (`plan/` or the existing excluded plan folder; see delivery-plan). Never name or link it from tracked files, commits, MRs or issues.
- **Evidence, not taste.** Every finding names a file and line range you read in this session, the concrete cost (bug risk, duplicated change, untestable branch, unreadable component) and the smallest refactoring that removes it. Scanner output is a list of candidates, not findings: confirm each one by reading the code.
- **Repository rules win.** Read `AGENTS.md` or `CLAUDE.md`, the architecture notes and `.claude/rules/` first. A pattern those files prescribe is not a finding, even if a generic React guide disagrees. A pattern they forbid is a finding even when it looks harmless.
- **Behavior stays.** Every proposed step must be behavior-preserving and verifiable by the repository's own scripts and existing tests. Where tests are missing, the first step of that theme adds characterization tests, not the refactoring.
- **No upgrades.** Dependency upgrades, framework migrations and new libraries are out of scope unless the user asks; name them as decisions (`D<n>`), not steps.

## Workflow

### 1. Scope and baseline

1. State the scope in one line: the whole repository, a folder or a feature. Ask only when the request leaves it genuinely open.
2. Record the baseline from commands you ran: branch and head commit, `package.json` scripts, the lint/typecheck/test status (`npm run typecheck`, `npm run lint`, `npm test` or the repository's equivalents, run once and quoted), test count and the current folder layout (`find src -type d`).
3. Note open plan steps that already touch the same files (delivery-plan README), so the audit does not propose work that is already scheduled.

### 2. Scan for candidates

Run the read-only scanner from the repository root:

```sh
node "${CLAUDE_SKILL_DIR}/scripts/scan.mjs"            # Markdown to stdout
node "${CLAUDE_SKILL_DIR}/scripts/scan.mjs" --json     # machine-readable
node "${CLAUDE_SKILL_DIR}/scripts/scan.mjs" --root src/components --top 20
node "${CLAUDE_SKILL_DIR}/scripts/scan.mjs" --root apps/<app> --since "3 months ago"
```

It lists, per category, the files worth opening: the largest modules, the most changed files, hook-heavy components, files that declare several components, components that reach into API, routing or environment code, repeated line blocks across files, modules nothing imports, import cycles, JSX text that bypasses i18n, source files without a co-located test, and a per-folder file count.

- **Scope.** The root defaults to `src/`, or to the repository root in a monorepo (build folders are skipped). Narrow it with `--root apps/<app>` or `--root libs/<lib>` for one project at a time: the import graph still covers the whole repository, so importers and tests outside the root count.
- **Thresholds** are flags (`--min-lines`, `--window`, `--top`). When the repository is small, lower them rather than reporting nothing.
- **Change counts** come from `git log --since` (default: six months) and appear next to the sizes. A large file nobody touches ranks below a medium one changed every week.

Know what the scanner cannot see before trusting an empty or a full list:

- Imports are resolved for relative paths, tsconfig `paths` and npm workspace packages. Anything else (another package manager's workspaces, generated code, a path built at run time) is invisible, so check "nothing imports" with a search for the symbol.
- Files named `index`, `main`, `app` or `setup` count as entry points and are never listed as unused, so a dead barrel is not reported.
- Cycles ignore `import type`. A cycle through a barrel is real, but the fix is usually in the barrel.
- The i18n check reads one line at a time: it misses text that sits alone on its own line between tags, and skips any line that calls `t(`, even when another string on that line is hard-coded. It knows only literal text and the `aria-label`, `title`, `placeholder` and `alt` attributes.
- Repeated blocks compare lines after whitespace is normalized: renamed variables hide a copy, and generated or declarative files (routes, fixtures) show up as copies.

### 3. Confirm findings

Open every candidate you intend to report and apply the heuristics reference. For each confirmed finding capture:

- **Where:** file and line range, plus the second location for duplication and the example path for a cycle.
- **Smell:** one of the heuristic names (for example `mixed-responsibilities`, `effect-derived-state`, `inline-subcomponent`, `duplicated-view-model`, `boundary-leak`, `missing-hook`, `hard-coded-text`, `untested-branch`, `misplaced-module`).
- **Cost:** what goes wrong today or on the next change, in one sentence.
- **Refactoring:** the smallest move that removes the smell (extract `X` into `components/<area>/X.tsx`, lift `Y` into `useY`, merge the two mappers into `z-view-model.ts`, move the file to `<folder>`), with the resulting public API.
- **Safety net:** which existing tests cover it, or which characterization test must come first.
- **Size and risk:** S/M/L and low/medium/high, with the reason.

Drop candidates you cannot justify with a cost. Say explicitly which scanner categories produced nothing.

### 4. Write the report

Write `plan/refactoring-audit.md` (or `plan/audit/<YYYY-MM-DD>-refactoring-audit.md` when the folder already holds audits) following the report template: baseline, structure assessment, findings grouped by theme and ordered by cost, decisions for the user, and the proposed steps table. Re-read an existing report before editing and keep the user's notes. Format it with the repository's Prettier when installed.

### 5. Hand the plan to delivery-plan

Load the delivery-plan skill and, within the same request:

- add the proposed steps to the plan README's step table with ids in that plan's scheme, status `ready` or `blocked`, and what each waits for (usually the characterization-test step of its theme);
- write one prompt per step that can start now, using the delivery-plan prompt format: the command line, the finding it fixes (quoted from the report), the exact files, the target API, the tests that must stay green, the repository's verification scripts and the boundaries ("behavior-preserving", "no dependency changes", "no push");
- put independent themes on parallel tracks and note where one step must land before another (shared files, renamed exports);
- record the decisions (`D<n>`) that change the plan's shape.

When no plan folder exists, create one as delivery-plan describes and say so.

### 6. Report

Answer in the user's language, short: the baseline, the three to five findings with the highest cost, the decisions to take, the folder paths written, what the scanner found nothing for, and what you could not check (for example runtime behavior or a browser). Point to the run order from the plan README.

The scanner has tests, run from the plugin checkout: `node --test skills/refactoring-audit/scripts/tests/*.spec.mjs`.
