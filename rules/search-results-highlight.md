---
paths:
  - 'src/**/*.tsx'
---

# Search result highlighting

Whenever a feature filters or searches a list (search bars, filterable dropdowns, model or deployment pickers, catalog search), render the matched text of each result with the kit's `Highlight` component, never a hand-made `<mark>` or regex highlighter, and never plain unhighlighted text.

```tsx
import { Highlight } from '@epam/ai-dial-ui-kit';

<Highlight text={item.title} query={searchQuery} />;
```

`Highlight` takes `text`, `query`, and optional `markClassName`, `className`, and `maxLines`; it highlights the first case-insensitive match and handles ellipsis with a tooltip on overflow. Confirm the current props with `getEntityDetails` before use. When the query lives above the component that renders results, pass it down as an explicit prop through every layer. If a call site cannot fit `Highlight`'s API, that is a kit gap to raise, not a reason to duplicate its logic.

Adapted from ai-dial-chat's `.claude/rules/search-results-highlight.md`.
