---
paths:
  - 'src/**/*.tsx'
  - 'src/**/*.css'
  - 'src/**/*.scss'
---

# Accessibility (WCAG 2.2 AAA)

Target WCAG 2.2 AAA where a criterion has an AA/AAA distinction (focus, target size, help text); colour contrast targets AA. Verify the relevant requirements rather than claiming blanket compliance. Apply these patterns whenever adding or reviewing interactive UI. Adapted from ai-dial-chat's `.claude/rules/a11y.md`.

## Names

- Use semantic elements (`button`, `nav`, `main`, `section`, headings) before `div`/`span`. A panel or dialog title is a real heading, and heading levels are not skipped: kit `Popup` renders its title as an `<h2>`, so the page needs an `<h1>`.
- A 2.0 kit `Button` (and its wrappers such as `PrimaryButton` and `GhostButton`) with a string `label` is named by that label and ignores `aria-label` (WCAG 2.5.3, label in name). Pass `aria-label` only when `label` is a ReactNode or the button is icon-only.
- `IconButton`, `FabButton` and `ToggleIconButton` need a name: `aria-label`, or a string `tooltipProps.tooltip`, which the kit uses when `aria-label` is absent. A ReactNode tooltip or a hand-wrapped `Tooltip` names nothing.
- Decorative icons inside an already-labelled control are `aria-hidden`.
- Items whose kind is shown only by colour or alignment (a user versus an assistant message, a notification type) get `role="group"` with an `aria-label`.
- A reusable field set or panel that different forms embed takes an optional `ariaLabel` prop and, when given one, wraps its root in `role="group"`, so it stays one named region without relying on the host's heading.
- `Spinner` is a status region named "Loading" in English unless it gets `ariaLabel`. Inside an element that already names the state (a labelled `role="progressbar"`, a labelled button, a `LiveRegion` with the localised text), wrap it in `<span aria-hidden>`; otherwise pass a localised `ariaLabel`.

## Dropdown overlays

A `Dropdown` overlay is `role="menu"` by default, and the trigger gets `aria-haspopup="menu"`. That fits only `items`, or a `renderOverlay` made of menu items. Otherwise set `overlayRole`:

- a panel of free-form content, or menu rows plus a footer of buttons (Clear, Apply): `overlayRole={DropdownOverlayRole.Dialog}` with `overlayAriaLabel` or `overlayAriaLabelledBy`, and `role="menu"` only on a wrapper around the menu rows;
- content that already has its own role (a card with `role="dialog"`): `overlayRole={DropdownOverlayRole.None}`.

The kit closes on Escape and returns focus to the trigger, so do not re-implement either in the overlay's `onKeyDown`. Its arrow-key navigation is on only for the menu role: a `Dialog` or `None` overlay whose rows rely on it passes `optionArrowNavigation`, and a custom roving-tabindex handler passes `optionArrowNavigation={false}`. Do not set `aria-haspopup` on the trigger: it follows `overlayRole`, and a hand-set value overrides the kit's.

## State

- A toggle exposes its state: `aria-pressed` for on/off (`ToggleIconButton` sets it itself), `aria-expanded` plus `aria-controls` (with a real `id` from `useId()`) for expand/collapse.
- Selection uses `aria-selected` only inside roles that support it (`tab`, `option`, `row`, `gridcell`) and `aria-current` for the current page or step. `aria-selected` on a plain button is invalid ARIA.
- A closed or hidden panel with focusable descendants uses `inert`, never `aria-hidden` alone, so focus cannot reach hidden content.
- Dialogs, drawers and menus restore focus to their trigger when they close. Prefer kit `Popup`, `SideDrawer` and `Dropdown`, which do this; pass `returnFocus={false}` to `Dropdown` only when the chosen action deliberately moves focus elsewhere.

## Announcements

Anything that changes without persistent visible confirmation (copied to clipboard, no search results, a save failure, streamed text) is announced through the kit `LiveRegion`, not a hand-rolled `role="status"` element. Kit components that already announce are not wrapped in another region, or the message is read twice: `Notification` and its wrappers, `StateScreen` with `announce`, `ErrorBoundary`, `SkeletonShimmer`'s `label`, and `ErrorText`/`CaptionText` with `announce`.

- Mount the region before its text: keep it outside conditionals and put the condition on its children. A region rendered in the same commit as its message is read late or not at all.
- Early returns per state (`if (isLoading) return …; if (hasError) return …`) unmount the region. Render it at the same position in every branch, including loading: as the first child of the fragment each branch returns, or once around a `content` variable the branches assign.
- An error boundary remounts its children, so a region inside it is recreated together with the error text. The kit `ErrorBoundary` already keeps its region outside the caught subtree; a hand-written boundary keeps the region in a parent and reports the failure through a callback.
- `LiveRegionPoliteness.Polite` (the default) for confirmations; `Assertive` only for real errors such as a failed submit.
- `ErrorText` and `CaptionText` are not live regions. A field error needs an `id`, the control's `aria-describedby`, and `aria-invalid` (2.0 `Input`, `Textarea`, and `Select` wire this through their `error`/`caption` props). A submit failure that must be heard takes `announce={LiveRegionPoliteness.Assertive}`; `announce` keeps the region mounted while `text` is empty, so render that `ErrorText` unconditionally, never `{error && <ErrorText announce={…} />}`.
- Announce once. Prefer making the visible message itself the region (`<LiveRegion as={LiveRegionElement.P}>`; an empty region takes no space). Only when the visible text cannot be the region, repeat it in a `visuallyHidden` region and mark the visible copy `aria-hidden`.
- Keep a button's label stable ("Copy response") and put the transient "Copied" in the region. Announce character limits only near the limit (for example, the last 10 characters), never on every keystroke.
- Streamed text (assistant output) goes in a container with `aria-live="polite" aria-atomic="false"`; do not toggle `aria-live` during the stream.

## Interaction and contrast

- `:focus-visible` gets at least the same visual change as `:hover`, in addition to the focus outline.
- An `onMouseEnter` that does real work (preloading) has an `onFocus` counterpart; no hover-only affordances.
- Touch targets reach 44×44 CSS px (2.5.5). Standard and large kit buttons already expose a 44px target, and `ButtonAppearance.Link` is exempt as inline text. `ElementSize.Small` (24px) kit controls meet only the AA minimum (2.5.8): use them where a dense design requires it and report each as a target-size exception.
- Text meets AA contrast: 4.5:1, or 3:1 for large text. Use `text-primary` for content text and `text-secondary` for secondary text.
- Control boundaries, icons that carry meaning, and the focus indicator reach 3:1 against adjacent colours (1.4.11).
- Respect `prefers-reduced-motion`; the kit's own animations already do.

## Scope

Accessibility gaps inside an installed package (`@epam/ai-dial-ui-kit` internals) are reported as kit gaps, not patched in `node_modules`.
