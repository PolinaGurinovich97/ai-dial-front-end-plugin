# Browse list

A page that lists things of one kind as cards: applications, toolsets, scheduled tasks, files. DIAL Chat's catalog and scheduled tasks pages follow it.

## Structure

```text
<main>  content area, scrolls vertically
├─ heading row         title (h1) + description  ·  PrimaryButton "New …" (plus icon)
├─ toolbar             Search (fills the row) · sort control · filter buttons
├─ Tabs                optional: one tab per type, each with its count
├─ result summary      optional: "12 results" in text-secondary, announced through LiveRegion
└─ card grid           CardShell × n
```

## Components

| Part | Kit component | Notes |
| --- | --- | --- |
| Primary action | `PrimaryButton` | Icon before the label (`IconPlus`). |
| Search | `Search` | Controlled value; debounce the query in the app, not in the component. |
| Sort | `GhostButton` (sort icon, current sort as the label, chevron after) opening a `Dropdown` | Mark the current option with `MenuItemMark.Check`. Not `Select`: it cannot show the sort icon. |
| Filters | `OutlinedButton` with a chevron, opening a `Dropdown`; or `ToggleChip` / `FilterChips` for on/off and pick-one filters | Show the active filter count in the label. |
| Types | `Tabs` | Counts on the tabs; `activeTab` and `onClick` are controlled by the page. |
| Card | `CardShell` | Always: never copy its rounded, raised look onto your own element. Change its layout with `className` (`flex-row items-center` for a compact card). |
| Card content | `EntityIdentity` (icon, type, name, version) at the top, `Badge` for status, `FolderPath` for location | Title `dial-h3-text`, description `dial-small-paragraph-text text-secondary` with `line-clamp-2`. |
| Search matches | `Highlight` | Wrap every searched text on the card (name, description) with `text` and `query`. |
| Empty, no results | `NoDataContent` | Different copy for "nothing yet" (with the primary action) and "nothing matches" (with a way to clear the search). |
| Loading | kit skeletons shaped like the cards, timed by `useSkeletonTiming` | Keep the grid's height stable. |

## Layout

- Grid: `grid grid-cols-1 gap-5 tablet-up:grid-cols-2 desktop:grid-cols-3`, centred, `max-w-[1116px] mx-auto`. Use `tablet-up:` only when the design has a tablet layout; otherwise go from one column straight to `desktop:grid-cols-3`.
- A card that opens details is a button or link inside the `CardShell`, with the card's name as its accessible name. Actions on the card (a "more" menu) are separate buttons and do not open the details.
- Mobile: the toolbar wraps. Search takes the full width on its own line, and sort and filters go on the next line. Tabs scroll or collapse as the kit's `Tabs` does on small screens.

## Behaviour

- Search, sort, filters, and the active tab live in the URL query when the page is linkable, so a reload keeps them.
- Opening a card opens [details-drawer.md](details-drawer.md) or navigates to the item's page; deleting uses [dialogs.md](dialogs.md).
- The result count changes are announced through `LiveRegion` (always mounted; condition its children).
