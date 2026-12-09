---
paths:
  - 'src/**/*.ts'
  - 'src/**/*.tsx'
---

# TypeScript and React

Use strict types; avoid `any` and unchecked assertions at external boundaries. Keep imports extensionless for TypeScript source (`./Component`, not `./Component.js`); keep extensions for non-code resources (`.css`, `.json`, images). Vite apps use `moduleResolution: "bundler"`.

Use `interface Props` for component props, never an inline anonymous type, and named function/constant symbols that match component filenames. Use `interface` for object shapes and `type` for unions and intersections. Only a component's own `Props` and `State` interfaces live in its file; shared interfaces go in `models/`, enums in `types/`. Prefer arrow-function constants, `async`/`await` with `try`/`catch`/`finally` over `.then()` chains (including the dynamic import inside `React.lazy`), and early returns. Never nest a ternary inside a ternary: use `if`/`else`, early returns, or `switch`. Prefer `value == null` over `value === null || value === undefined` unless the two must be distinguished. Use `void` only for intentional fire-and-forget calls whose errors are handled. Handle rejected promises and clean up subscriptions, timers, and async effects. Use `/* … */` for comments that span several lines and `//` only for short single-line notes.

A wrapper that passes most props through destructures only what it uses and spreads the rest (`({ wrapperOnly, ...innerProps }) => <Inner {...innerProps} />`). Defaults it also needs locally go before the spread, so caller values override them; derived or state-managed props go after it, so they always win.

Keep components focused on their responsibilities, and keep helper functions out of component files: put them in the app's utils, grouped by domain concept (`utils/attachment.ts`, not `utils/generate-attachment-id.ts`). Apply memoization when it addresses a demonstrated rendering concern; do not wrap every component or callback mechanically. Use string enums for exported, reused, or compared finite sets of statuses, modes, and variants (`enum UploadStatus { Idle = 'idle' }`); keep transport values stable.

## Naming

- Components and hooks: PascalCase folder and file matching the exported symbol (`AttachmentCard/AttachmentCard.tsx`, `useAttachmentCard/useAttachmentCard.ts`); no `index.tsx` component files. Tests go in a `tests/` subfolder.
- Other files (utils, models, types, constants, services): kebab-case, without `.utils` / `.types` / `.constants` suffixes. Never put a file and a directory with the same name side by side.
- Event callback props are `onEvent` (`onSubmit`, `onClose`); handlers declared inside a component are `handleEvent` (`handleSubmit`), and a local handler adapting a prop callback calls the `onEvent` prop.
- Booleans start with `is`, `has`, `can`, `should`, or `will` (`isOpen`, `hasError`, `canSend`).

## i18n and boundaries

All visible strings and accessible names, `aria-label` values included, use i18n, with keys from the project's key enum, never a string literal passed to `t()`. Add the enum member in the same change as the messages-file entry. Before adding a key, search the English messages file for the same text: generic labels such as "Cancel", "Save", or "Copy" live once in a shared namespace (for example, buttons) and are reused; a feature-scoped key is only for wording that is, or will become, specific to that feature. Keep routing, session/API configuration, and deployment-specific values outside presentational components. Match the actual source layout rather than copying paths from another repository.
