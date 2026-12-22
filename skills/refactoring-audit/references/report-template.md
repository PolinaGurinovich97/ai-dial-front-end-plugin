# Audit report template

The report is written to the local plan folder. In the template below, `text → path` stands for a Markdown link; a bare path links to itself. The template avoids real link syntax so that validators that do not skip code fences accept this file.

```markdown
# Refactoring audit: <repository> (<YYYY-MM-DD>)

Local file; the plan folder is listed in .git/info/exclude. Scope: <whole repository | folder | feature>.

## Baseline

- Branch `<name>` at `<sha>`, <date>.
- `npm run typecheck`, `npm run lint`, `npm test`: <pass/fail, test count>.
- Scanner: the refactoring-audit scanner with `<flags>`; categories without candidates: <list>. Change counts since <date>.
- Open plan steps touching the same files: <ids or none>.

## Structure

<Five to ten lines: how the source is organised today, where the rules (AGENTS.md, architecture notes) and the layout disagree, and the target layout, as a tree if it changes.>

## Findings

Ordered by cost; grouped by theme. Ids are `F<n>`.

### Theme A: <name>

| Id  | Smell                  | Where              | Cost           | Refactoring                    | Safety net                                       | Size / risk |
| --- | ---------------------- | ------------------ | -------------- | ------------------------------ | ------------------------------------------------ | ----------- |
| F1  | mixed-responsibilities | src/<path>:<lines> | <one sentence> | <smallest move, resulting API> | <existing spec or "characterization test first"> | M / low     |

<One short paragraph per finding only when the table cell cannot carry the evidence: quote the code locations you read and the alternative you rejected.>

## Decisions

- **D1.** <A choice that changes the plan's shape, with the options and your recommendation.>

## Proposed steps

| #   | Step                              | Fixes  | Waits for | Size |
| --- | --------------------------------- | ------ | --------- | ---- |
| R1  | Characterization tests for <area> | F1, F2 | nothing   | S    |
| R2  | Extract <X> and lift <useY>       | F1     | R1        | M    |

Tracks that can run in parallel: <A: R1→R2; B: R3>. Steps are mirrored in the plan README; prompts live in prompts/.

## Not checked

<Browser behavior, runtime performance, CI, anything you could not run.>
```

Rules:

- One row per finding; a finding without a cost sentence is not reported.
- `Where` cites what you read in this session, with line ranges.
- Step ids use the existing plan's scheme when the README already has one (for example a new letter track such as `R1`, `R2`); never reuse an id.
- Keep the report free of secrets, hostnames and emails.
