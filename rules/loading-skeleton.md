---
paths:
  - 'src/**/*.tsx'
---

# Loading skeletons

The kit ships `Skeleton`, `SkeletonShimmer`, `SkeletonListRow`, `SkeletonListRows`, `useSkeletonTiming`, and the `SKELETON_*` constants. Look them up through the `ai-dial-ui-kit` MCP server, and take delays, durations, tones, and bar widths from the kit; never copy those numbers into the app. Adapted from ai-dial-chat's `.claude/rules/loading-skeleton.md`.

## What the skeleton replaces

- Only data loaded from the server. Titles, navigation, tabs, labels, inputs, buttons, and footers stay rendered and usable; Cancel and Close keep working. Disable a button only when its action needs the loaded data.
- One `SkeletonShimmer` per container, not per row. Build icon-and-text rows with `SkeletonListRows`, or `SkeletonListRow` inside a shimmer you own, instead of hand-composing them.
- One primary loading indicator: never a full-size spinner over or instead of a skeleton.
- Never show an empty or no-results state while the skeleton is shown.

## Shape and layout

- The skeleton mirrors the structure of the content it stands in for: a circle per image or icon, a bar per text line, a paragraph as two bars with the second shorter.
- The container keeps its height when the content arrives. Get the height from the skeleton rows in normal flow or from a sized slot, never a pixel height added for the skeleton. Hold the space during the delay with the `placeholderClassName` that `useSkeletonTiming` returns.

## Timing

- Use `useSkeletonTiming` for the show delay and the minimum display time. Never hand-roll `setTimeout` for either.
- A `Suspense` fallback unmounts as soon as the chunk loads, so the minimum display time does not apply there.
- Apply the returned `contentClassName` only to content that mounts once per load; on items that remount it replays the reveal.

## Accessibility

`SkeletonShimmer` sets `aria-busy` on the container and hides its blocks; do not add or strip those attributes. Announce loading through an always-mounted `LiveRegion`, and only once the skeleton is drawn. Under reduced motion the kit shows a static skeleton; add no motion of your own.

## Tests

Import `SKELETON_DELAY_MS` and `SKELETON_MIN_DURATION_MS` from the kit instead of literal timer values, and assert on roles and accessible names, not on the kit's DOM structure or classes.
