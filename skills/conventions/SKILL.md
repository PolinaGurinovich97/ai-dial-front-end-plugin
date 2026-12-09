---
name: conventions
description: DIAL front-end coding conventions for TypeScript and React, tests, @epam/ai-dial-ui-kit usage, styling tokens, accessibility, responsive layout, RTL, i18n, and iframe-embedded (Quick App) host integration. Use before writing or editing source, test, or style files in an application built on the DIAL UI kit.
user-invocable: false
paths:
  - '**/src/**/*.ts'
  - '**/src/**/*.tsx'
  - '**/src/**/*.css'
  - '**/src/**/*.scss'
---

# DIAL front-end conventions

If the project has `.claude/rules/dial-frontend/`, Claude Code already loads those rules by file path. They are the project's copy and may contain intentional local changes, so follow them and skip this skill.

Otherwise, before editing, read the rules that match the files you are about to change:

| Changing | Read |
| --- | --- |
| `.ts` / `.tsx` source | [typescript.md](../../rules/typescript.md), [rtl.md](../../rules/rtl.md) |
| `.tsx`, `.css`, `.scss` | [ui-kit.md](../../rules/ui-kit.md), [accessibility.md](../../rules/accessibility.md), [responsive.md](../../rules/responsive.md), [rtl.md](../../rules/rtl.md) |
| UI with loading states | [loading-skeleton.md](../../rules/loading-skeleton.md) |
| Search or filter results | [search-results-highlight.md](../../rules/search-results-highlight.md) |
| `*.spec.*` / `*.test.*` | [tests.md](../../rules/tests.md) |
| An app that runs inside a DIAL host iframe | [embedded-app.md](../../rules/embedded-app.md) and the [embedded profile](../../profiles/embedded.md) |

An application is iframe-embedded when its README, configuration, or source says it is rendered by DIAL Chat in an iframe (for example as a Quick App or a custom application viewer/editor), or when it contains a host bridge module that exchanges `postMessage` events with `window.parent`. When unsure, treat it as standalone and say so.

Project instructions take precedence: `CLAUDE.md`, `AGENTS.md`, `.claude/rules/`, and established code conventions override these defaults. When they conflict, follow the project and mention the conflict rather than silently picking one.
