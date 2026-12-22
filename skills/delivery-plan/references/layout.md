# Plan layout and templates

```text
plan/                         # excluded through .git/info/exclude
├── README.md                 # index: steps, upstream prompts, Sequence
├── completion-plan.md        # the full plan
├── design/                   # optional: designs the prompts cite (page-designs.md)
├── <topic>/                  # optional design documents with diagrams
└── prompts/
    ├── NN-<change-name>.md   # one prompt per open step in this repository
    ├── <repo>/               # prompts that run in another repository
    ├── requests/             # drafts of messages to other teams
    └── superseded/           # replaced prompts, kept for reference
```

Step ids are short and stable: numbers for this repository's steps (`8`, `8b`), and a letter and a number for a separate track (`K1`, `Q2`). Upstream prompts are numbered per repository (`bff/04`). Decisions are `D<n>`, and requests to another team are `<Team> A.<n>` or `K0b`. Never reuse an id.

## README.md

In the templates below, `text → path` stands for a Markdown link with that text to that path, and a bare path is a link to itself. They are written this way so that repository validators that do not skip code fences accept this file.

```markdown
# <Project> plan

This folder is local. `.git/info/exclude` lists `/plan/`, so Git never sees it.

- completion-plan.md is the full plan. <one line on its sections>
- prompts/ holds one prompt per open step. Prompts of finished steps are deleted (<dates and ids>). prompts/<repo>/ runs in `../<repo>`. prompts/requests/ holds drafts you send yourself.

## How to use a prompt

1. Start a fresh session in the target repository and paste the whole prompt file; its first line is the command.
2. Proposal-only prompts stop at the artifacts; review them, then apply.

## Steps

| #   | Change / action                    | Status  | Waits for                             |
| --- | ---------------------------------- | ------- | ------------------------------------- |
| 8   | `<change>` (MR !68)                | merged  | nothing; archived in the MR (`<sha>`) |
| 8b  | <change> → prompts/08b-<change>.md | ready   | nothing                               |
| 10  | <change> → prompts/10-<change>.md  | blocked | <issue>; D4                           |

- **Step 8** is MR !68 (`<sha>`, merged as `<sha>`): what it did, what it left open, what was not checked.

## <Upstream> prompts

| Id  | Change / request | Unblocks | When |
| --- | ---------------- | -------- | ---- |

## Sequence

<When and from which state it was written.>

### State

- **<Repository or team>.** <head, tags, what landed, what is open>

### Phase 1: now, <n> tracks in parallel

**<Track>** (<repository>), one MR each, in this order:

1. ~~<finished item>~~: MR !77, merged.
2. **<step>.** <id> → prompts/<file>.md. <why now, what it waits for>

**Requests** (you send them; skip any already sent):

### Phase 2: next

### Phase 3: stable releases, rollout and release

### Phase 4: later, with other owners

### Decisions to take with product and design
```

Statuses: `ready`, `in progress`, `blocked`, `merged`, `done`, `parked`. Every `merged` or `done` row names its MR or PR and commit. Every `blocked` row names what it waits for.

## Full plan sections

1. State: what changed since the last baseline, with dates.
2. Gaps against the goal or design, per screen or capability.
3. Upstream state per repository (branches, release lines, tags) and what each step needs from it.
4. Requests to other teams: who, what, why, state, and a link to the draft.
5. Decisions (`D<n>`), each with options and a recommendation, and risks.
6. Path to done:
   - the definition of done;
   - milestones (table: milestone, items, waits for);
   - what is out of scope, and why;
   - the quality track;
   - what other teams must deliver (table with "State on <date>").
7. Appendices with exact requested shapes.

## Step prompt

```markdown
/opsx:propose <what the change does, one sentence> # or a plain task line

Change name: `<change-name>`. Proposal only: stop after the artifacts and their validation.

Start from <branch> `<sha>` or later. <What changed in the code since the plan was written and matters here.>

Preconditions. Check each one, and stop and report any that fails:

- **<dependency>.** <how to check it>

Read first:

- <the repository's AGENTS.md, specs, docs and the files involved>
- <plan files by path; they are local: never link them from tracked files>

Change:

1. **<part>.** <specifics, with the facts and their source>

Tests:
Docs and specs:

Verification:

- <the repository's real scripts>, then the final check once.
- Report what was not run (browser, live service, container), and formatting failures in untracked files without reformatting them.
```

## Request draft

```markdown
Draft <message | issue | comment> for <team or repo#issue>. <Language and why.> You send it. <Any naming restriction.>

---

<the message itself>
```
