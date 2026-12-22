---
name: delivery-plan
description: Create and maintain a local, git-excluded delivery plan for this repository and the sibling repositories it works with. It covers the full plan, a step table, one prompt per open step, upstream prompts, drafts of requests to other teams, page designs with pictures, parallel tracks and a run order. Use for "make a plan", "see what is done and refresh the plan", "update the prompts and the plan", "give me the run order", "what do I run after what", "write the prompt for a step", "draft a request, issue or comment" for the plan, "design the pages", "take screenshots", "improve the design and add it to the plan", or the same requests in another language. Each refresh checks every claim against git, GitHub, GitLab and npm before editing. It never pushes, posts or edits another repository without an explicit request.
---

# Delivery plan

A delivery plan is a local folder of Markdown that says what is done, what is open, what each step waits for, and in which order to run the steps, across this repository and its siblings. It is the user's working notebook, never a tracked file.

Read [the layout and templates](references/layout.md) before creating or restructuring a plan, and [the refresh checklist](references/refresh-checklist.md) before any status update. Read [page designs](references/page-designs.md) before drawing or rendering a page.

## Ground rules

- **Local only.** The plan folder is listed in `.git/info/exclude` (check it; add `/<folder>/` if missing). Never link or name it from tracked files, commits, MRs, PRs or issues. Prompts tell the agent that runs them the same.
- **Find the existing plan first.** Look for an excluded folder that holds a `README.md` and `prompts/` (for example `plan/`, `local-plans/` or `<repo>-plan/`). Use it. Create `plan/` only when none exists and the user asked for a plan.
- **Facts from sources, not memory.** Every status, commit, MR/PR number, tag, version and date comes from a command you ran in this session (refresh checklist). Write absolute dates. Say "not checked" for anything you could not verify, such as a browser, CI, a container, a live service, or GitLab without an API token.
- **Preserve the user's edits.** Re-read a plan file before editing it. Make targeted edits, and do not rewrite sections the user maintains, unless they ask for a full rewrite.
- **Format** edited files with the repository's own Prettier (`node_modules/.bin/prettier --write <files>`) when it is installed. Never reformat files outside the plan.
- **Publication needs an explicit request.** Commenting on an issue, sending a message, pushing, opening an MR or PR, and editing another repository each need an explicit request for that action. A request to publish one draft covers that draft only.

## What a plan holds

See the layout reference for templates.

- `README.md`: the index. It holds the step table (id, change or action, status, what it waits for), the upstream prompt table, the Sequence (state, phases with parallel tracks, decisions) and short notes per finished step.
- A full plan (for example `completion-plan.md`): the background, upstream state, feasibility, decisions (`D<n>`), risks, the definition of done, milestones and what other teams must deliver.
- `prompts/`: one runnable prompt per open step. Repository subfolders (for example `prompts/bff/`, `prompts/keys/`) hold prompts that run in another repository. `prompts/requests/` holds drafts of messages to other teams. `prompts/superseded/` keeps replaced prompts for reference.
- `design/` (optional): designs the prompts cite. Either a designer's prototype copied in, or pictures of every page made with the render script, with the idea, the rules and the approval in its `README.md` and the prototype as `prototype.patch`. Steps that build a page name their pictures.
- Optional: separate design documents with diagrams.

## Workflows

### Create a plan

1. Ask for the goal and scope if they are unclear; otherwise state your understanding in one line.
2. Survey the facts (refresh checklist): this repository, the siblings it depends on, open issues and PRs, released versions.
3. Write the full plan, then `README.md`, then one prompt per step that can start now. Steps that wait for others get a row with what they wait for and no prompt yet.
4. Add the folder to `.git/info/exclude`.
5. Report the folder, the steps that can start now, and the decisions the user must take.

### Refresh ("see what is done and refresh the plan")

1. Run the refresh checklist across every repository and team the plan names. Fetch first.
2. Compare each open row and Sequence item with the facts:
   - merged, with its MR or PR and merge commit;
   - in progress, with its branch;
   - unblocked, because what it waited for has landed;
   - changed upstream, for example a new tag, a release candidate, or a fact that contradicts the plan.
3. Update, in this order:
   - the step and upstream tables;
   - the Sequence: the state, the phases, struck-through finished items, and the numbering;
   - the full plan's milestones and its "what other teams must deliver" table;
   - each open prompt, where a base commit, a dependency, a file layout or a fact it relies on changed.
4. **Delete the prompt of a finished step**, and record the deletion in the README's prompts line. Remove or replace every link to it, and check for dangling links afterwards.
5. Report in the user's language:
   - what is done, with ids;
   - what changed in the plan and the prompts;
   - anything you could not check;
   - the run order (below).

### Run order ("give me the run order", "what do I run after what")

Answer from the README after a refresh, in the user's language:

- **Tracks.** One per repository that can run in parallel (one session each), plus requests the user sends. Inside a track, list the steps in order with their prompt links.
- **Dependencies.** Name the points where one track waits for another (for example "after K1's proposal review").
- **Phases.** Now, next, releases, later.
- **First move.** End with the immediate first command in each track.
- Keep it short; it is a checklist, not the plan.

### Write a step prompt

- **First line.** The command that runs it, for example `/opsx:propose <change-name>` where the target repository uses OpenSpec, or a plain task otherwise. Name the repository and branch base (a commit or tag from the refresh).
- **Body.** The scope, the preconditions to check (stop and report when one fails), and what to read first, from the target repository's own instructions. Add the facts it relies on, with their source, the change itself, the tests and the docs and specs to update.
- **Verification.** The target repository's real scripts. List what it must report as not run.
- **Boundaries.**
  - "Proposal only" unless the user authorised implementation.
  - Never link the plan folder.
  - No push or MR without a go-ahead.
  - No secrets, hostnames or emails.
  - Report formatting failures in untracked local files and do not reformat them.

### Design pages ("design the pages", "take screenshots")

Follow [page designs](references/page-designs.md). In short:

1. Check the assumptions about the product.
2. Render the pages of the default branch with [render-pages.mjs](scripts/render-pages.mjs). It needs a page set for the application: the plugin ships one for DIAL Chat in `scripts/apps/`. For any other application, write one into the plan's `design/page-set.mjs` and pass it with `--app`, so it stays local like the rest of the plan.
3. Prototype on the real kit in a temporary worktree.
4. Render light, dark and phone, and store the pictures in `design/`.
5. Write one prompt per page.

Bugs found on the way become a separate first step. The direction waits for the user's approval. The same script shows a finished step next to its design.

### Draft a request to another team

- **Language.**
  - Internal chat or GitLab messages: the language that team uses in that channel, in a colloquial tone. Ask when it is unknown.
  - Public GitHub issues and comments (for example `github.com/epam/*`): English.
- **Audience.**
  - In public drafts, never name internal or private repositories, products or plans: anything whose `origin` is not public, such as GitLab projects.
  - Justify a request by generic client needs or by public components.
- **Content.**
  - Lead with the ask.
  - Cite the code or PRs you checked.
  - Keep comments short: status, what is done, what is still needed, and why.
- **Saving.** Save the draft under `prompts/requests/`. Publish only on an explicit request, and record the link in the plan afterwards.

## Scripts

`<skill-dir>` in the references is this skill's folder: `${CLAUDE_SKILL_DIR}`. Run the scripts from the repository root with `node "${CLAUDE_SKILL_DIR}/scripts/render-pages.mjs" …`; they never write into the plugin.

The scripts have tests, run from the plugin checkout: `node --test skills/delivery-plan/scripts/tests/*.spec.mjs`.
