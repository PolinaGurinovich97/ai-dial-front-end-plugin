---
paths:
  - 'src/**/*.tsx'
---

# Loading skeletons

The kit ships `Skeleton`, `SkeletonShimmer`, `SkeletonListRow`, `SkeletonListRows`, `useSkeletonTiming`, and the `SKELETON_*` constants. Read the full guide with the `ai-dial-ui-kit` MCP server's `getEntityDetails("skeleton")` before building a loading state, and take delays, durations, tones, and bar widths from the kit; never copy those numbers into the app. Adapted from ai-dial-chat's `.claude/rules/loading-skeleton.md`.

## Built-in loading first

- A `Grid` loads with `loading`, `loadingAppearance={GridLoadingAppearance.Skeleton}`, and a localised `loadingLabel`. Do not swap its data for placeholder rows.
- A `Dropdown` has no height of its own. In `renderOverlay`, the skeleton block carries the panel's real width and at least three lines. With `items`, use a single `DropdownItemType.PlainText` item (`className: 'p-0!'`) whose `label` is the one shimmer block, never one item per placeholder row.

## What the skeleton replaces

- Only data loaded from the server. Titles, navigation, tabs, labels, inputs, buttons, and footers stay rendered and usable; Cancel and Close keep working. Disable a button only when its action needs the loaded data.
- One `SkeletonShimmer` per container, not per row. Build icon-and-text rows with `SkeletonListRows`, or `SkeletonListRow` inside a shimmer you own, instead of hand-composing them.
- Only the shimmer container animates; the header, inputs, and footer around it stay static and interactive.
- One primary loading indicator. A spinner and a shimmer never both run at full strength for the same load: the second one stays quiet, such as a small spinner in the input beside a "Scanning…" caption while the list shimmers. Never a full-size spinner over or instead of a skeleton.

## Shape and layout

- The skeleton mirrors the structure of the content it stands in for: a circle per image or icon, a bar per text line, a paragraph as two bars with the second shorter.
- Bar widths come from `SKELETON_BAR_WIDTHS`, cycled by row index, and rows alternate dark and light. `SkeletonListRows` does both; when you compose `SkeletonListRow` yourself, alternate its `textTone`. The design's rhythm (about 40% / 70% / 100%) differs from the constant today: keep the constant and report the gap to the kit, never hardcode the design widths.
- The container keeps its height when the content arrives. Get the height from the skeleton rows in normal flow or from a sized slot, never a pixel height added for the skeleton.

## Timing and state order

- Use `useSkeletonTiming` for the show delay and the minimum display time. Never hand-roll `setTimeout` for either.
- Mount the skeleton on `showPlaceholder` with `placeholderClassName`, which holds the space invisibly during the delay. Render content, empty, and error states only on `showContent`: during the delay `showSkeleton` and `showContent` are both `false`, so `showSkeleton ? skeleton : content` flashes the empty state. The order is loading → error → empty → content.
- Apply the returned `contentClassName` only to content that mounts once per load; on items that remount it replays the reveal.
- The kit removes the skeleton at once and fades in only the content, where the design asks for a crossfade. Do not hand-roll a fade-out of the skeleton; that is a kit gap.

## Suspense

- A `Suspense` fallback unmounts as soon as the chunk loads, so the minimum display time does not apply there.
- Inside a popup, dropdown, or overlay that is already open, `fallback={null}` opens the surface at 0 px and it jumps when the chunk arrives. Use the same skeleton component as the panel's `isLoading` state, so the chunk wait and the data wait read as one skeleton, and pass `{ delay: 0 }` to `useSkeletonTiming` there.
- `fallback={null}` is right only for something with no visible surface until it loads.

## Accessibility

`SkeletonShimmer` sets `aria-busy` on the container and hides its blocks; do not add or strip those attributes, and give the blocks no focus or label of their own. Announce loading through its `label` (also on `SkeletonListRows`), passed only once the skeleton is drawn: `label={showSkeleton ? t(…) : undefined}`. The shimmer keeps that region mounted, so do not wrap it in another `LiveRegion`; use an external, already-mounted `LiveRegion` and leave `label` unset only when the message must be heard the moment the skeleton mounts. Under reduced motion the kit shows a static skeleton; add no motion of your own.

## Tests

Import `SKELETON_DELAY_MS` and `SKELETON_MIN_DURATION_MS` from the kit instead of literal timer values, and assert on roles and accessible names, not on the kit's DOM structure or classes.
