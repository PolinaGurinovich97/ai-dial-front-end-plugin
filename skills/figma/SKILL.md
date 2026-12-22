---
name: figma
description: Design-to-code workflow for Figma designs in DIAL front-end apps. Use when the user shares a figma.com URL or asks to implement a Figma design, screen, or component; it reads the design through the Figma MCP server, reconciles mobile and desktop frames, maps everything to @epam/ai-dial-ui-kit components and DIAL tokens, then builds it with the build-ui workflow.
argument-hint: '<figma.com URL>'
---

# Figma design to code

Translate a Figma design into React components that follow the app's conventions: React 19, TypeScript, Tailwind with the DIAL theme, and Generation 2 `@epam/ai-dial-ui-kit` components. Semantics and accessibility matter more than pixel-perfect fidelity.

Adapted from ai-dial-chat's `figma` skill.

## 1. Fetch the design

This needs the Figma MCP server. Check which Figma tools the session actually has before calling one; the names below are the official server's. If it is not available, say so and work from what the user can supply (exported frames, screenshots, a description) instead of guessing, and never claim fidelity to a frame you have not seen.

- Parse the URL: `figma.com/design/:fileKey/…?node-id=:nodeId`, replacing `-` with `:` in the node id. `figma.com/board/:fileKey/…` is a FigJam file; use the FigJam tool instead.
- Call `get_design_context` with the file key and node id. If it returns **Code Connect** snippets, prefer them: they map design components to code components directly.
- **Responsive variants.** Look for sibling frames at mobile and desktop sizes (typically 360/375/390 and 1280/1440/1920). When both exist, fetch both and reconcile the differences before writing code. When only desktop exists, ask before deriving a mobile version. Follow [responsive-design](../responsive-design/SKILL.md) for the breakpoint mapping.
- Note the states the frame shows and the ones it is missing (hover, focus, disabled, loading, empty, error). Ask about missing states that matter instead of inventing them.

## 2. Map the design to the app

Before writing new code, decide what each part of the design becomes:

| Design element | Map to |
| --- | --- |
| Buttons, inputs, selects, dropdowns, popups, tabs, notifications, tables, skeletons | A Generation 2 kit component, found with the `ai-dial-ui-kit` MCP server (`searchEntity`, `getEntityDetails`) |
| Icons | Tabler icons (`@tabler/icons-react`) with the kit's icon stroke |
| Colors | DIAL theme utilities (`bg-layer-*`, `text-primary`, `border-*`, `bg-control-*`). Never copy hex values from Figma; if no token matches, ask |
| Typography | Kit `dial-*-text` classes (look them up with `getEntityDetails("typography")`). Never copy font sizes |
| Spacing and layout | Tailwind spacing utilities and flex/grid; logical properties for direction |
| Existing app patterns | Search the app's own components before building a new one |

Record the mapping briefly, including any capability gap, and treat gaps as the [UI policy](../../rules/ui-kit.md) decision table says.

When the dial-design plugin is installed, also check its DIAL page patterns (through its `dial-design-vibecode` skill) for the same kind of screen. Where the frame matches a pattern's layout (browse grid, details drawer, editor form, settings), keep the pattern's structure and components so the screen stays consistent with the rest of DIAL. Where the frame and the pattern differ, the Figma frame wins; note the difference. Without dial-design, compare against the plugin's own [page patterns](../../patterns/README.md) the same way.

## 3. Build

Implement with the [build-ui](../build-ui/SKILL.md) workflow: i18n for every visible string and accessible name, all states, accessibility, RTL, mobile and desktop layouts, and co-located tests. Additionally:

- Avoid absolute positioning unless the design requires it and no flex or grid layout can express it.
- Do not add dependencies without asking.
- Keep components small and split at logical boundaries.

## 4. Verify against the design

Run the project's typecheck, lint, and tests. When the app runs, compare the screen with the Figma frames at each width the design covers. The [responsive audit](../responsive-design/SKILL.md#audit-a-running-app) produces the screenshots. Report deliberate differences, such as a kit component that looks slightly different from the drawing, separately from defects.
