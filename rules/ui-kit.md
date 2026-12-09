---
paths:
  - 'src/**/*.tsx'
  - 'src/**/*.css'
  - 'src/**/*.scss'
---

# UI policy

This is the design-system policy for applications built on `@epam/ai-dial-ui-kit`. The dial-frontend plugin's skills (create-app, build-ui, review, setup) all apply it.

## Discover and select

Use the installed `@epam/ai-dial-ui-kit` MCP server's `searchEntity` and `getEntityDetails` tools for kit discovery and examples. When the dial-design plugin is installed, its `kit-lookup.mjs` (`search`, `info`, `type`, `classes`, used through its `dial-design-vibecode` skill) reads the same installed manifest and works without MCP. Inspect the actual installed types when a signature needs confirmation. If neither is available, report that limitation; do not claim verification, invent exports, or install packages during review. Ordinary local application-code search is allowed.

A new screen without a design starts from the closest DIAL page pattern (browse grids of `CardShell`, details in a `SideDrawer`, editor forms of `FormSection`, settings in a `Popup`), keeping the app's own shell and navigation. The patterns come from the dial-design plugin when it is installed, and otherwise from the dial-frontend plugin's `patterns/` folder.

Use Generation 2 components for new UI. Identify them from their documented export and generation, not an arbitrary local variable name. Do not introduce legacy `Dial*` components as an implicit fallback: `searchEntity` ranks Generation 2 first, and a legacy result carries a "Use instead" pointer to follow. Use a `Dial*` component only when the lookup shows it has no Generation 2 replacement. When migrating a `Dial*` call site, confirm the new signature with `getEntityDetails`; props differ between generations. Existing unrelated legacy usage is reported separately from the requested change.

| Need                                                      | Action                                                                        |
| --------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Suitable approved component                               | Read its example and use its real API.                                        |
| Existing components can be composed                       | Compose them with application-owned props/hooks as needed.                    |
| Nonessential capability is absent                         | Explain the limitation and simplify the design.                               |
| Essential capability has a small suitable native fallback | Preserve semantics, keyboard behavior, and tokens; document why it is needed. |
| Essential capability requires substantial new work        | Explain the gap and resolve the missing scope or design decision.             |

Application components, semantic layout elements, and custom business hooks are allowed. Prefer a kit control only when it preserves the required behavior, semantics, states, and accessibility. A visually similar substitute is insufficient.

## Styling and accessibility

Use the application's verified Tailwind/theme keys and the kit's documented tokens. Use documented `dial-*-text` typography classes. Keep semantic palette values in the application's Tailwind theme stylesheet (in DIAL apps usually `src/styles/tailwind-theme.css`, a copy of ai-dial-chat's `tools/tailwind/theme.css`); application-wide layout dimensions belong in the app's root stylesheet (usually `src/styles/index.css`) and may define the shell geometry where no design-system layout token exists. Components should reuse that scale or Tailwind spacing utilities rather than introduce unrelated one-off values. Do not add arbitrary component colors or typography. Computed geometry and CSS custom-property assignment may use inline styles when static utilities cannot represent the behavior. Ordinary layout primitives do not require a fallback waiver.

For an explicitly pixel-preserving migration, retain exact legacy values only within the agreed migration scope. Record affected styling and rationale in its existing change/design artifact. Record accepted visual corrections; accessibility and semantic fixes must not be silently reversed for screenshot equality. This exception does not apply to unrelated new UI.

Prefer Tailwind utilities over the `style` prop; use `style` only for computed values and CSS custom properties. Compose conditional classes with `mergeClasses`, never template literals or `.join(' ')`, and call it during render, not at module scope: a module-level `mergeClasses(…)` runs on import and breaks every test that mocks the kit. Use full literal utilities for dynamic alternatives.

Write Tailwind v4 canonical classes: `shrink-0`/`grow` (not `flex-shrink-0`/`flex-grow`), `wrap-break-word` (not `break-words`), `wrap-anywhere` (not `[overflow-wrap:anywhere]`), `inset-s-*`/`inset-e-*` (not `start-*`/`end-*`), a trailing `!` (`h-1!`), scale values over arbitrary ones (`z-70`, not `z-[70]`), `w-(--x)` for CSS variables, `*:flex-1` (not `[&>*]:flex-1`), `translate-y-[-3px]` (not `-translate-y-[3px]`), `@container` (not `[container-type:inline-size]`), and an arbitrary value over an arbitrary property (`gap-[0.04em]`, not `[gap:0.04em]`). When the project lints with `tailwindcss/enforces-canonical-classname`, its message names the replacement for anything not listed.

Use Tabler icons (`@tabler/icons-react`) and pass the kit tokens on every outline icon: `size={DIAL_ICON_SIZE.MD} stroke={DIAL_KIT_ICON_STROKE}`, never the literal `1.5` and never Tabler's default 2px. Filled glyphs (`Icon*Filled`) take no stroke. Empty-state illustrations come from the kit's `NoDataContent`; a custom illustration of 48px or more takes `stroke={1}`. Decorative icons are `aria-hidden`.

Border widths use plain Tailwind: `border` (1px) for controls, standalone dividers, and table frames; `border-2` for active or selected highlighting; `0.5px` in a stylesheet for dividers inside a table.

Every screen works in the DIAL light and dark themes. Colour comes only from kit token classes, which switch with the theme. Do not:

- use `dark:` variants or your own `prefers-color-scheme` / `.dark` / `[data-theme=dark]` styles;
- use fixed colours (`text-white`, `bg-[#…]`, hex or `rgb()` values);
- pick styles by theme (`isDark ? …`).

The one exception is brand art: logos need light and dark versions. A region rendered in another theme redefines the tokens on its root and wraps itself in `ThemeScope`, so its overlays follow.

Preserve visible focus, meaningful control names, disabled/loading/error/empty states, and reduced-motion preferences. Interactive UI must support keyboard use and both LTR and RTL.

## Kit upgrades

When an upgrade breaks a build or a prop disappears, read the `Breaking Changes` entries between the old and new version in `node_modules/@epam/ai-dial-ui-kit/dist/CHANGELOG.md` (a dev version `x.y.z-dev.N` maps to release `x.y.z`), follow `dist/migration-guides/<version>/` when present, and confirm the current signature with `getEntityDetails` before fixing. The MCP server reads the kit manifest once at startup: after an upgrade in a running session, reconnect it (`/mcp`) before trusting a "not found".

## What verification proves

Typechecking checks supported API signatures; lint checks its configured rules; tests check the behaviors they exercise. MCP lookup and manual review add evidence. The plugin's ui-kit-review and i18n-strings scanners list candidates for review; they are not validators. None of these proves complete design-system, visual, or accessibility conformance. Report unavailable or incomplete checks explicitly.
