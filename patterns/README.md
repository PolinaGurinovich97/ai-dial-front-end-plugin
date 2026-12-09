# DIAL page patterns (fallback)

These are text descriptions of the typical DIAL Chat 2.0 screens. The build-ui and figma skills use them when the dial-design plugin is not installed. When dial-design is installed, its page patterns, which are built from the Figma files and checked by its validator, take precedence, and these files are not used.

A pattern says which kit components a screen is built from and how they are arranged. It does not give exact props: confirm every prop with the kit's MCP server (`getEntityDetails`) or the installed type declarations before writing code.

## Pick a pattern by layout

| The screen is… | Pattern |
| --- | --- |
| A list or browse page of things: applications, toolsets, tasks, files | [browse-list.md](browse-list.md) |
| The details of one item, opened over a list | [details-drawer.md](details-drawer.md) |
| A create or edit form for one entity | [editor-form.md](editor-form.md) |
| Preferences, integrations, permissions | [settings.md](settings.md) |
| Rows and columns of data | [table.md](table.md) |
| A destructive confirmation, a picker, or a short dialog | [dialogs.md](dialogs.md) |

Pick by structure, not by name. A "runs history" page is a table, and a "model library" page is a browse list. When nothing fits, say so, build from the rules below, and report the screen as approximate.

## What every DIAL screen keeps

- **The app's own shell.** A pattern fills the content area; it never replaces the app's navigation. A new top-level page adds one item to the existing navigation.
- **No header bar above the content.** A page starts with a heading row: the title (`dial-h1-text`) with an optional description in `text-secondary` at the start, and the primary action (`PrimaryButton`, often with a plus icon) at the end. On mobile the action stays visible: it wraps under the title or becomes an icon button with an accessible name.
- **Gutters and width.** Content has 32px inline gutters on desktop (`desktop:px-8`) and 16px on mobile (`px-4`). Browse grids are centred with a maximum width of about 1116px.
- **Overlays.** Details and moves open in a `SideDrawer`. Confirmations use `ConfirmationPopup`; pickers and settings use `Popup`. All of them render in a portal, so they follow the theme with no extra code.
- **States.** Every data view has loading, error, empty, and content states, in that order. Loading uses the built-in `Grid` or `Dropdown` loading, or kit skeletons timed by `useSkeletonTiming`. Empty and no-results states use `NoDataContent`, never a hand-made message block. See the [loading-skeleton rule](../rules/loading-skeleton.md).
- **Colour and type.** Only kit token classes (`bg-layer-base`, `bg-layer-raised`, `text-primary`, `text-secondary`, `border-tertiary`, …) and the `dial-*-text` typography classes, so the screen works in light and dark.
- **Engineering layer.** Every string goes through i18n, including the example copy in these files. Layout is mobile-first with the `mobile:` / `desktop:` variants, direction uses logical properties, and icons take `stroke={DIAL_KIT_ICON_STROKE}`.

## Plain layout where no component exists

Search the kit first: each release adds components. When nothing fits, plain layout from kit token classes is allowed:

- **Panel** (a static section in a form or builder, not a clickable card): `rounded-xl border border-tertiary bg-layer-raised p-4`. It has no hover lift; that is what separates it from `CardShell`.
- **List row**: `flex w-full min-w-0 items-center gap-2 rounded-lg px-3 dial-small-text text-primary`, with a hover background from the control tokens and at least 44px of height on touch screens.
