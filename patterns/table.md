# Table

Rows and columns of data: runs, usage, users, files, any admin list where people compare values across items.

## Structure

```text
<main>
├─ heading row   title (h1) + description  ·  primary action
├─ toolbar       Search · filters · bulk actions (shown when rows are selected)
└─ Grid          fills the remaining height
```

## Components

| Part | Kit component | Notes |
| --- | --- | --- |
| Table | `Grid` (also exported from `@epam/ai-dial-ui-kit/grid`) | AG Grid with the kit's theme: `columnDefs`, `rowData`, `getRowId`, `ariaLabel`. Use its own `loading`, `emptyState*`, and `filteredEmptyState*` props rather than rendering skeletons or `NoDataContent` around it. |
| Selection | `selectedRowIds`, `onSelectionChange` | Bulk actions in the toolbar act on the selection and say how many rows they affect. |
| Row actions | `getContextMenuItems` | A row's "more" menu; keep the most common action as a visible button only when the design shows it. |
| Search matches | `Highlight` in a custom cell renderer | |
| Status cells | `Badge` | |

## Layout and behaviour

- The grid needs a definite height: put it in a flex column (`flex min-h-0 flex-1 flex-col`) so it fills the space under the toolbar.
- Mobile: a wide table scrolls horizontally inside the grid, never the page. When people mostly read one item at a time on mobile, the design may switch to a list of cards there; ask before inventing that.
- Sorting and filtering state lives in the URL when the page is linkable.
- Column headers, cell labels, empty-state copy, and the grid's `ariaLabel` go through i18n.
- Hand-built `<table>` markup is only for a small static table the `Grid` cannot draw, such as a summary of a few values; keep it semantic (`th` with `scope`, a caption or an accessible name).
