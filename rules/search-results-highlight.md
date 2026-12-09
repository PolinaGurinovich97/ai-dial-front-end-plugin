---
paths:
  - 'src/**/*.tsx'
---

# Search result highlighting

Whenever a feature filters or searches a list (search bars, model or deployment pickers, catalog search), render the matched text of each result with the kit's `Highlight` component, never a hand-made `<mark>` or regex highlighter.

```tsx
import { Highlight } from '@epam/ai-dial-ui-kit';

<Highlight text={item.title} query={searchQuery} maxLines={1} />;
```

`Highlight` takes `text`, `query`, and optional `markClassName`, `className`, and `maxLines`; it highlights the first case-insensitive substring match and handles ellipsis with a tooltip on overflow. Confirm the current props with `getEntityDetails` before use.

- Kit components that search already highlight: `Dropdown` with its search field highlights the remaining item labels, and `EntityIdentity` takes a `query`. Pass them the query; do not wrap their labels in another `Highlight`. The kit `Select` search does not highlight matches today: report that as a kit gap rather than building a highlighter for it.
- `maxLines` defaults to 2. Pass `maxLines={1}` in list rows and menu items, as the kit itself does.
- `Highlight` matches the query exactly as given, surrounding spaces included. Pass it the same normalised (trimmed) query the filter uses, or a query such as `"abc "` keeps a row in the results with nothing highlighted.
- Highlight the visible field that contains the match. When the match is in a field that is not shown (a description, tags) or the search is by words or fuzzy, the title may legitimately have nothing to highlight.
- When the query lives above the component that renders results, pass it down as an explicit prop through every layer. If a call site cannot fit `Highlight`'s API, that is a kit gap to raise, not a reason to duplicate its logic.

Adapted from ai-dial-chat's `.claude/rules/search-results-highlight.md`.
