---
name: init
description: Install the DIAL front-end rules into the current project's .claude/rules/dial-frontend/ so Claude Code loads them automatically by file path, or update an earlier installation after a plugin upgrade.
disable-model-invocation: true
argument-hint: '[--embedded]'
---

# Install DIAL front-end rules into the project

Plugins cannot ship path-scoped rules. This command copies the plugin's rules into the project, where Claude Code loads them automatically for matching files, and where teammates get them from the repository even without the plugin.

## Steps

1. **Locate the project.** Use the current working directory. Stop if it has no `package.json`, and say so.

2. **Choose the rule set.** Install every file in [the plugin rules folder](../../rules/) except `embedded-app.md`: today `typescript.md`, `tests.md`, `ui-kit.md`, `accessibility.md`, `responsive.md`, `rtl.md`, `loading-skeleton.md`, and `search-results-highlight.md`, but list the folder rather than trusting this sentence. If an earlier installation has a file the plugin no longer ships (for example `accessibility-responsive.md`), offer to remove it. Install `embedded-app.md` as well when `$ARGUMENTS` contains `--embedded`, or when the project is clearly rendered inside a DIAL host iframe (see the detection note in [conventions](../conventions/SKILL.md)). If unsure, ask.

3. **Match the source layout.** The rules' `paths:` globs assume sources under `src/`. Check where application sources actually live. For an Nx or other monorepo (`apps/*/src`, `libs/*/src`, `packages/*/src`), rewrite each glob for those roots, for example `src/**/*.tsx` becomes `apps/*/src/**/*.tsx` and `libs/*/src/**/*.tsx`. Keep the file-type part unchanged.

4. **Write each file** to `.claude/rules/dial-frontend/<name>.md`. Keep the frontmatter first, then insert this line directly after it, using the version from [plugin.json](../../.claude-plugin/plugin.json):

   ```markdown
   <!-- Installed by the dial-frontend Claude Code plugin v<version>. Local edits are allowed; /dial-frontend:init shows differences before it updates this file. -->
   ```

5. **Never overwrite silently.** When a target file exists:
   - Identical apart from the marker line: skip it.
   - Different: show a short summary of what differs, separating the plugin's newer text from apparent local edits, and ask whether to replace, keep, or merge. Local edits may be deliberate.

6. **Leave everything else alone.** Do not modify other files under `.claude/rules/`, `CLAUDE.md`, settings, or MCP configuration.

7. **Report** the files written, skipped, or kept, any rewritten globs, and remind the user to commit `.claude/rules/dial-frontend/` so the team shares the same rules. Rerun this command after updating the plugin to pick up rule changes.
