---
name: i18n-strings
description: Audit and fix untranslated user-visible text in a DIAL front-end application — headings, button and menu labels, aria-label/title/placeholder/alt, empty states, errors, tooltips, notifications. Finds JSX text and literal text attributes, raw t('…') keys instead of key-enum members, literal text in label maps and errors, and duplicate values in the English messages file. Use to check the whole app, one source root, or the current branch.
argument-hint: '[source roots] [--base <ref>] [--locale <path>]'
---

# i18n strings

Every string a user reads or hears is translated. Adapted from ai-dial-chat's `i18n-strings` skill, for applications.

## The rule

- Every user-visible string goes through i18n: JSX text, a heading or title, `aria-label`, `title`, `placeholder`, `alt`, a tooltip, an empty state, an error, a notification, and every text prop passed to a kit component.
- Keys follow the project's convention. In DIAL apps that is an `I18nKey` string enum (in new apps `src/i18n/i18n-keys.ts`), and `t()`, `i18n.t()`, and `<Trans i18nKey>` take a member: `t(I18nKey.AppLoading)`, never `t('app.loading')`. A new key goes into the enum and the English messages file in the same change.
- A string with values in it uses interpolation (`'Version {{version}}'`) or i18next plurals (`_one` / `_other`), never English assembled from fragments, because word order differs by language.
- Reuse a generic key (Cancel, Save, Retry, Close) before adding a feature-scoped duplicate with the same text.
- Brand and product names that are never translated (`DIAL`, `OpenAI`) may stay literal.

## Inputs

Run the scanner that sits next to this file, from the project root:

| Mode         | Command |
| ------------ | ------- |
| Everything   | `node "${CLAUDE_SKILL_DIR}/scan.mjs"`. Scans `src/`, `apps/*/src`, `packages/*/src`, `libs/*/src` |
| Some roots   | `node "${CLAUDE_SKILL_DIR}/scan.mjs" apps/garden/src` |
| This branch  | `node "${CLAUDE_SKILL_DIR}/scan.mjs" --base <ref>`. Covers branch commits, uncommitted changes, and untracked files |
| Locale file  | add `--locale <path>` when the English messages file is not found automatically |
| Machine      | add `--json` |

The scanner skips tests, stories, and type declarations. It finds the English messages file at `<root>/i18n/en.json`, `<root>/i18n/locales/en.json`, `<root>/locales/en.json`, or `public/locales/en/translation.json`.

## Signals

| Signal                        | Means |
| ----------------------------- | ----- |
| `jsx-literal-text`            | prose written straight into JSX: `>Save<`, `{'Save'}`, or a line of text between JSX lines |
| `literal-text-attr`           | a text prop or attribute (`title`, `aria-label`, `placeholder`, `alt`, `label`, `tooltip`, `description`, `message`, `heading`, …) set to a literal string; a template built only from variables is skipped |
| `raw-translation-key`         | `t('…')`, `i18n.t('…')`, or `i18nKey="…"` with a string instead of a key enum member |
| `literal-text-field`          | an object text field (`message`, `title`, `label`, `*Label`, `*Message`, …) set to an English literal: a label map, an error, or a notification built without `t()` |
| `duplicate-translation-value` | the same English text under two keys of the messages file (plural forms of one key are ignored). With `--base`, only groups with a key the branch added |

## Workflow

1. **Scan** in the requested mode. With no scope given, scan everything and report the per-root totals first.

2. **Verify each hit in context.** A hit is a candidate. Drop it when:
   - the text is not user-visible: a test id, a log line, a URL, a CSS value, a key, or code shown as code;
   - it is a brand or product name that is never translated (say so in the report);
   - a `literal-text-field` is a machine-facing message: an error object returned to an API or a host protocol, never rendered;
   - a `duplicate-translation-value` is a context-specific word whose translation can differ by place (a filter "Shared" versus a folder "Shared"). Keep it and say why. A generic action label ("Save", "Retry", "Back") or the same full message in two features is never such a case: reuse one key.

3. **Report** by source root, then file: `path:line`, the text, and the fix: the key enum member and the messages-file entry it becomes.

4. **Fix (only when asked).**
   1. Add an enum member, named in PascalCase after its path (`settings.saveFailed` → `SettingsSaveFailed`). Reuse an existing member when the English text already exists; search the messages file first.
   2. Add the key to the English messages file.
   3. Replace the literal with `t(I18nKey.Member)` (or `i18n.t` outside components). For an accessible name, pass the translated string to the same prop.
   4. Update tests that matched the old literal to read the text from the messages file or by role and name.

5. **Verify.** Rerun the scanner on the touched roots (the fixed hits should be gone), then run the project's typecheck, lint, and tests.
