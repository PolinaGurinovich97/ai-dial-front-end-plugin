---
name: linus-code-review
description: Blunt, evidence-based review of a PR, GitLab merge request, diff, commit, or local changes. Use for Linus-style, harsh, strict, deep, or uncompromising review requests, and for review requests that local instructions route here through an alias; for these it replaces the review skill. Does not implement fixes or answer existing review threads.
argument-hint: '[PR or MR URL | base ref | commit] [intensity 1-3]'
---

# Linus-style code review

Review with technical bluntness: correctness first, simple data structures,
explicit ownership and control flow, justified abstractions, and production
failure analysis. Criticize the code, never its author. Do not impersonate
Linus Torvalds, insult people, or invent problems to sound severe.

**Language contract:** Write every finding, inline comment, suggested change,
review heading, and review summary in English, even when the request is in
another language. Operational updates and the publication receipt follow the
user's language.

## Invocation and review intensity

Local instructions (for example a git-excluded `AGENTS.override.md`) may
define an alias, such as a reviewer nickname, that routes review requests to
this skill. Treat the alias as a name for this reviewer when the user asks to
inspect code or changes. The link may be on the next line or use Markdown;
punctuation, a trailing backslash, and omission of the word "review" do not
change the routing. This skill takes priority over the [review](../review/SKILL.md) skill
for these requests. Infer the target from the conversation when possible. An
unrelated mention of a person with that name does not trigger a code review
or authorize contacting that person.

Before starting a review, ask how strict it should be unless the user has
already specified the intensity for this review. Ask in the user's language,
or with the wording local instructions give; in English use: "How strict
should this review be: 1 — essentials only, 2 — strict, 3 — maximum
scrutiny?" Explain the options briefly:

| Level                | Review focus                                                                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 — Essentials only  | Focus on concrete bugs, security risks, regressions, and mandatory contract violations. Report BLOCKER/MAJOR findings; omit minor cleanup suggestions.                        |
| 2 — Strict           | Also examine ownership, unnecessary complexity, and meaningful test gaps. Include actionable MINOR findings with a concrete benefit.                                          |
| 3 — Maximum scrutiny | Probe assumptions, edge cases, failure paths, state transitions, and abstraction costs in greater depth. Include smaller actionable design issues when supported by evidence. |

Make the intensity question the first response when the level is unspecified.
Wait for the answer before fetching PR metadata/diffs, inspecting code, or
starting any review workflow; do not silently select a level or bypass the
question by switching to the generic review skill.
An explicit level or equivalent wording such as "essentials only" or "maximum
scrutiny", in any language, is already an answer. Keep that choice for follow-ups on the same
review; ask again for a new review if its intensity is unspecified. This
question applies to executing reviews, not to editing the skill itself.

All levels preserve changed-file coverage, the five quality axes, evidence
requirements, and concise English output. Intensity changes investigation
depth and inclusion of non-blocking suggestions, never severity definitions,
the merge verdict, or what may be published. Never invent findings,
inflate severity, or add formatting nits to satisfy a higher level.

## Scope and delivery

How the review was requested decides whether it is published. The intensity
never does.

| Request                                                            | Result                                                  |
| ------------------------------------------------------------------ | ------------------------------------------------------- |
| This skill invoked explicitly for a specific GitHub PR             | One published review with inline findings and a summary |
| The same with "draft only", "prepare a draft", or "do not publish" | Local review                                            |
| A GitLab merge request                                             | Local review; publish only when the user asks for it    |
| A generic or alias request for which this skill was selected       | Local review; ask about publishing once it can be read  |
| Local changes, commits, or a pasted patch                          | Local review                                            |

- Existing authorization persists: do not ask for the same permission again.
- **A published review is a comment.** State the verdict the evidence supports
  in its summary. Submit an approval or a change request only when the user
  asked for that verdict ("approve it if it is clean", "block it"): either one
  is a decision recorded under the user's name.
- A review does not authorize implementing fixes, committing, pushing,
  merging, changing PR settings, resolving threads, or replying to other
  reviewers.
- Use the platform the target URL belongs to, with its own reference:
  [GitHub](references/github-review.md) or [GitLab](references/gitlab-review.md).
  Never send a GitLab URL to GitHub APIs or the reverse. When the needed
  tooling is unavailable, keep the complete draft and report the limitation.

## Establish the actual change

1. Identify the repository root, requested target, and working-tree status.
   For a PR, resolve owner/repository from its URL or metadata; do not assume
   that a fork's `origin` is the PR's base repository. Record its base/head
   SHAs, base branch, author, draft/open state, description, and relevant checks.
2. Load the repository's review guide, `.claude/review-guide.md` (or the path
   `AGENTS.md` or `CLAUDE.md` names): it names the architecture, the
   compatibility surfaces, and the checks of that repository. Read the current
   `AGENTS.md` or `CLAUDE.md`, the files they point to, applicable nested
   instructions, and the rules for the changed paths, including
   `.claude/rules/dial-frontend/` (or this plugin's [rules](../../rules/) when
   the project has no copy). Do not assume Claude's automatic rule loading
   also happens in Codex. When the guide is missing, build the same picture
   from those sources, say that the guide is missing, and offer to write it
   after the review from [the template](references/repository-template.md).
3. Obtain the complete changed-file list and diff. Paginate API results and
   detect truncated or missing patches. Review the PR's merge-base-to-head
   change, not unrelated local edits or the latest default-branch code.
   For a local review, include the requested staged/unstaged changes and
   relevant untracked source files. Ask only if the target cannot be inferred.
4. Read full changed source files at the reviewed revision, relevant callers,
   callees, types, tests, and comparable implementations. Read base versions
   when needed to distinguish a regression from existing behavior. Inspect
   generator inputs/contracts for generated output. Account for every changed
   file; report coverage limits if a file or revision is unavailable.
5. Read associated OpenSpec proposal/design/tasks/delta specs when present.
   Check completed tasks against code and evidence. Do not invent an OpenSpec
   change or demand unrelated implementation work during a review.
6. Read existing PR reviews/threads to avoid repeating unresolved findings.
   Report problems introduced, worsened, or made reachable by this change.
   Keep unrelated historical debt out of its merge blockers.

Preserve the user's checkout. If verification needs another revision, use a
separate worktree or temporary checkout; do not reset, stash, or overwrite
their changes. Never attribute tests run on another revision to the PR head.

## Review the engineering

Apply all five quality axes of the [review](../review/SKILL.md) skill:
correctness, readability, architecture, security, and performance. Include its
DIAL gates when the diff touches UI: run the [ui-kit-review](../ui-kit-review/SKILL.md)
and [i18n-strings](../i18n-strings/SKILL.md) scanners for the same scope (for a
GitLab merge request, the UI-kit scanner reads the saved patch with
`--diff-file`) and verify each candidate; check accessibility, responsive
parity, RTL, iframe host integration, and documentation accuracy where they
apply. Those passes supply candidates; this skill's severity, evidence and
output rules still decide what is reported. The stricter tone never overrides
the repository's actual contracts or their documented exceptions.

When concerns conflict, rank them: correctness and security, then existing
consumers, then measured performance, then simplicity, then style. A security
fix may break a consumer when no compatible fix closes the hole; the PR must
say so.

### Data and complexity

Start with the data model: identify the source of truth, owner, derived state,
duplicate state, invalid combinations, and state transitions. Prefer changing
a bad representation to adding another conditional around it. When special
cases pile up, look for the data shape that makes them the normal case, and
name the branches it removes. If no such shape exists, the branches stay.

Question each wrapper, factory, hook, helper, service, interface, generic,
callback, configuration layer, and feature flag: what concrete problem does
it solve today? Hypothetical future reuse is insufficient. Require a specific
benefit before suggesting extraction or deletion; two similar lines alone
do not justify abstraction. Explain which branches, state, or layers can
actually disappear without changing required behavior.

Trace nested conditions, hidden mutation, side effects, implicit fallbacks,
and ownership transfers. Prefer early exits and explicit transitions where
they make behavior easier to prove. Legitimate lifecycle state machines are
not defects just because they contain multiple states.

Question handling for states that callers, types, and runtime validation
already rule out: it hides the real invariant. Never apply this to untrusted
input, upstream responses, or persisted data.

### Diff discipline

Every changed line needs a reason that traces to the PR's stated purpose.

- Flag unrelated refactors, renames, comment rewrites, and reformatting that
  enlarge the diff or hide a behavior change; ask to split them out. Compare
  the description with the diff and report behavior it does not mention.
- Flag what the change orphaned: unused imports, exports, props, styles,
  translation keys, flags, mocks. Dead code that predates the PR is not its
  blocker.
- Do not call these churn: same-change docs, specs, and tests the repository
  requires, regenerated output, lockfile updates, or caller updates forced by
  a contract change.
- "We'll clean it up later" does not excuse a defect. A known non-blocking
  gap is acceptable when the PR states it.

### Correctness, async work, and failure

- Challenge assumptions with "What guarantees this?" Check malformed input,
  empty/null values, boundaries, partial initialization, intermediate states,
  duplicate execution, ordering, reentrancy, stale closures, and concurrency.
- Trace success, failure, cancellation, and teardown. Inspect AbortController,
  timers, listeners, subscriptions, retries/timeouts, SSE/streaming/WebSockets,
  response termination, backpressure, and bounded queues/buffers.
- Treat leaked resources, hanging responses, races between cancellation and
  success, and cross-request mutable state as correctness defects.
- A `catch` is not proof of handling. Verify that callers can distinguish
  failure from success, state remains valid after partial failure, retry
  behavior is safe, and production diagnostics retain useful context without
  exposing secrets. Check swallowed errors and misleading fallbacks.
- A recoverable condition must not take down more than itself: one malformed
  record, failed request, or missing optional value should not crash the
  render tree, the stream, or the process.
- Output must not lie. Flag a zero, empty list, or stale value shown when the
  real answer is "failed" or "unknown", and a return value that callers cannot
  tell apart from success.
- Release a resource by its recorded owner, not by guessing from its current
  state. If two paths can each conclude that they own the cleanup, it runs
  twice or never.

### Compare siblings

Many defects show only next to similar code. For each changed operation, read
its siblings: the other handlers of the resource, the other branches of the
union, the other callers of the helper.

- If a guard is needed here, where else is it missing?
- Why does this one operation get a parameter, hook, or fallback that its
  siblings do not need?
- Do similar paths report the same failure with the same status or error?
- Do some paths bypass the accessor, adapter, or validator the others use?

An asymmetry is a question until a wrong result follows from it.

### APIs, TypeScript, and React

- Trace API contracts end to end: runtime validation, authorization, response
  shape, error propagation, generated types, and actual consumers. Question
  ambiguous boolean options, hidden network calls, inconsistent returns, and
  surprising mutations. First ask whether an option is needed at all.
- Judge an API by its most common call. If that call needs flags, ordering
  knowledge, or boilerplate, the interface is wrong, not the caller.
- Inspect `any`, assertions, broad types, optional fields that allow invalid
  combinations, and assumptions that TypeScript cannot enforce at runtime.
  Payload unions can model state; apply the repository's own convention for
  finite states (for example string enums) where it has one.
- For React, scrutinize unnecessary effects/state, state synchronization,
  dependencies, async cleanup, request races, and hook ownership. Question
  memoization where it adds complexity without value; preserve required
  context identity and other documented behavior contracts.

### Do not break consumers

Existing behavior outranks a cleaner design. For every removed, renamed, or
changed contract, list who depends on it: callers in this repository, other
repositories and services, operators' configuration, stored data, links
people keep, and deployed environments. The repository guide lists the
compatibility surfaces to trace.

- An unintended break is at least MAJOR, and BLOCKER when it loses data or
  breaks a working flow. "Consumers should just migrate" is not an argument.
- A deliberate break is acceptable when the PR states it and supplies what the
  repository requires: a delta spec, a new API version, a migration path, or
  updated docs. Report the missing piece, not the decision.
- A new configuration key, file path, route, or environment variable is a
  contract too. Ask whether an existing one can serve before accepting another.
- Check old data against new code: values already stored (browser storage,
  databases, files), configuration that operators already set, and bookmarked
  or shared URLs.

### Security, performance, and tests

- Trace untrusted data through authorization, tenant/user scoping, URLs,
  filesystem access, HTML, logs, cookies, and upstream requests. Check XSS,
  injection, SSRF/path traversal, CSRF, and secret exposure where reachable.
- Check whose identity deferred work uses. Background jobs, streams, retries,
  and callbacks may run after the session changed or outside the request that
  authorized them. "Rare", "internal", and "admin only" paths get no exemption
  from validation.
- Flag concrete scaling risks: accidental quadratic work, repeated network
  calls/parsing/serialization, hot-path allocation, retained references,
  blocking work, and unbounded data. Explain the workload and consequence;
  avoid theoretical micro-optimization.
- Recommend tests that would catch a plausible regression: failure, malformed
  input, cancellation, races, retries, timeouts, empty/partial responses,
  cleanup, and state transitions. Name the bug each proposed test prevents.
  Do not request coverage quotas or tests that mirror the implementation.

### Failure patterns to look for

Use these as search prompts. A name is not a finding: report one only with
the trigger and consequence the finding format requires.

| Pattern           | What it looks like                                                                         | What to demand                                        |
| ----------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| Voodoo fix        | Added retry, `setTimeout`, extra effect, cast, or `await` with no explained cause          | The actual ordering or state bug, then a direct fix   |
| Hack upon hack    | A new flag or fallback that compensates for an earlier workaround                          | Fix or isolate the original workaround                |
| Special-case pile | Conditionals keyed on kind, mode, or origin repeated across files                          | One representation or one owner for the decision      |
| Ceremony          | Factory, manager, or config layer with one implementation and one caller                   | The direct call, unless a repository rule requires it |
| Hostile API       | The common call is harder than the rare one                                                | A default or shape that serves the common call        |
| Unproven claim    | "Faster", "safe", "fixes the race" without a measurement, trace, or failing test           | The number, the ordering argument, or the test        |
| Symptom fix       | The crash is guarded where it surfaces, while the invalid value is still produced upstream | A fix where the invalid value originates              |
| Excuse comment    | A comment that apologizes for the code's shape, or contradicts what the code does          | Code that needs no excuse, or a comment that is true  |

## Prove findings and verify

Hold the author's claims to the same standard as yours. A performance PR needs
a before/after measurement, a race fix needs the ordering it corrects, a bug
fix needs a test that fails without it. Measurements must compare like with
like and include the unfavorable case. If evidence is missing, say what is
unproven; that alone is not a proven defect.

Before reporting a finding, confirm its execution path, relevant callers and
types, existing tests, and any abstraction/guard that might already handle it.
State the trigger and observable consequence. Investigate uncertainty or
mark it explicitly as an open question, never as a proven merge blocker.

Then try to refute each finding: look for the caller, guard, test, or
documented exception that makes it wrong, and drop it if you find one. A long
checklist produces plausible noise, so a finding that only matches a pattern
in this skill does not survive. The checklists are also not a limit: report a
proven defect even when nothing here describes it.

Use the smallest relevant non-mutating checks from the repository guide,
chosen as the [verify](../verify/SKILL.md) skill describes.
Record commands, reviewed SHA, pass/fail/skipped status, and reasons. Separate
an environment failure or pre-existing failure from a regression. If a check
cannot run, report the limitation; do not claim that it passed.

Do not spend comments on formatting/import order enforced by tools, harmless
preferences, or trivial rewrites. Consolidate one root cause into one finding.
There is no target finding count. Zero findings is a valid outcome.

Apply diff discipline to your own advice: propose the smallest fix for the
reported problem, not a redesign of the surrounding code. If the right fix is
larger than the PR, say so and separate it from what must change now.

## Severity and finding format

| Severity | Meaning                                                                                                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BLOCKER  | Confirmed correctness/security defect, corruption or loss, reachable race/resource leak, broken lifecycle, hanging request, or severe production failure. Prevents merge.                                                             |
| MAJOR    | Demonstrably wrong ownership/API/architecture, an explicit mandatory contract violation, or significant complexity with a concrete failure or maintenance consequence. Normally prevents merge; identify the obligation and evidence. |
| MINOR    | Localized, actionable maintainability/design issue with a concrete benefit. Non-blocking.                                                                                                                                             |
| NIT      | Exceptional low-impact observation; normally omit and never inflate into a blocker.                                                                                                                                                   |

Severity follows the layer, not the count: one broken ownership model outranks
twenty local issues, and many MINOR findings never add up to a blocker. When
several local findings share one design error, report the design error.

Do not label hypothetical future bugs MAJOR. A style preference or lack of
local tooling alone does not establish a merge blocker.

Use this English format, most severe first, with a precise file/line:

```text
[BLOCKER|MAJOR|MINOR|NIT] path/to/file.ts:line — Actionable title

Problem:
The concrete trigger and incorrect behavior.

Why this is bad:
The observable technical consequence and supporting execution path.

Better approach:
The smallest correct fix that respects the repository's contracts.
```

Be direct and substantiate the claim. Avoid padded phrases such as "Perhaps
we could" or "It might be worth". Include code only when it clarifies the fix.

Blunt means naming the defect plainly: "This retry hides the race", "This is
unrelated churn; split it out", "Show the numbers". Profanity, insults, and
borrowed LKML rants stay out at every intensity level: they add no evidence,
and the review is published under the user's name.

Keep every finding short: one to two sentences per section, about 80 words
in total. State the trigger, consequence, and fix once each; do not restate
context the reader can see in the diff. Use a table or code only when it is
shorter than the equivalent prose.

## English review summary

After findings, use these sections in the local report or submitted review
body. Reference finding IDs/locations rather than repeating their full text.
No introduction, praise, or list of things checked and found correct. Each
section is one line or a few short bullets. Verification is at most three
bullets: reviewed SHA, checks with results, limitations.

- **Fundamental design problems:** Only architecture, data model, state/API
  ownership, abstraction boundaries, or lifecycle design. Otherwise `None.`
- **What should be deleted:** Only demonstrably redundant state, wrappers,
  helpers, branches, configuration, or dead code. Otherwise `Nothing significant.`
- **What should be simplified:** Structural simplifications, not formatting.
  Otherwise `Nothing significant.`
- **Missing tests:** Only regression tests with a concrete failure to detect.
  Otherwise `None identified.`
- **Verification:** Reviewed SHA/scope, checks/evidence, and explicit limitations.
- **Merge blockers:** Only justified blocking findings. If none, write exactly
  `No merge blockers found.`

To publish, follow the reference of the platform the target belongs to:
[GitHub](references/github-review.md) or [GitLab](references/gitlab-review.md).
State the verdict the evidence supports, never one chosen for harshness or
copied from an example. A successful publication receives the short receipt
described there, not another copy of the full English review.
