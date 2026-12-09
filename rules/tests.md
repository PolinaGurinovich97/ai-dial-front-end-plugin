---
paths:
  - 'src/**/*.spec.ts'
  - 'src/**/*.spec.tsx'
  - 'src/**/*.test.ts'
  - 'src/**/*.test.tsx'
---

# Tests

Use Vitest, never Jest, and Testing Library. Test observable behavior, not private state or copied implementation details. Give controls real accessible names instead of adding ARIA only to satisfy a test. Adapted from ai-dial-chat's `.claude/rules/spec.md`.

## Files and naming

- Co-locate tests with the source, in a `tests/` subfolder for components (`Button/tests/Button.spec.tsx`). Use `.spec.ts`/`.spec.tsx` for new files, never `.test.*`.
- One top-level `describe` per unit, named after the exported symbol; nested `describe` blocks for distinct behaviors (`'Header — mobile'`).
- `it` descriptions are complete third-person sentences that state the outcome: `it('calls onClose when Cancel is clicked')`.
- Extract repeated renders into an arrow-function helper: `const renderHeader = (props?: Partial<Props>) => render(<Header onMenuToggle={vi.fn()} {...props} />);`.

## Queries and interactions

- Query in this order: `getByRole` with `name`, `getByLabelText`, `getByText`, and `queryBy*` for absence. Never `data-testid`; use `container.querySelector` only for CSS-level behavior (classes, CSS variables, `style`) that no semantic query reaches.
- Use `userEvent` for user interactions. Use `fireEvent` only for low-level events `userEvent` has no API for, such as `paste` or a `keyDown` with custom modifiers.
- Behavior behind a timer (tooltip delay, debounce, exit animation, skeleton timing) runs on fake timers, not on the real clock with `waitFor`: `vi.useFakeTimers({ shouldAdvanceTime: true })` with `userEvent.setup({ delay: null })`, and `vi.useRealTimers()` in `afterEach`.
- Cover the keyboard, loading, error, and cancellation paths of changed interactions.

## Mocks

- Mock external boundaries, not the behavior under test. `vi.mock()` at module level, exposing only what the test exercises; partial mocks spread `await importOriginal()`. Use `vi.mocked(fn)` for typed access and `vi.clearAllMocks()` in `beforeEach` when mock state could leak.
- An object-literal mock of `@epam/ai-dial-ui-kit` includes `DIAL_KIT_ICON_STROKE: 1.5`; without it every icon fails at import time.
- When the component renders a kit `LiveRegion`, the kit mock spreads the real `LiveRegion` and `LiveRegionElement` from `vi.importActual` instead of stubbing them.
- A mocked `ErrorText` or `CaptionText`, or the `error`/`caption` of a mocked 2.0 `Input`/`Textarea`/`Select`, renders a plain element with an `id` linked through `aria-describedby` and `aria-invalid`, as the kit does, never `role="alert"`. Assert that wiring or the text.
- Against the real kit, a `Spinner`'s name is on its inner `role="img"` element: query `getByRole('img', { name })`. A `Spinner` mock forwards `ariaLabel`.

## Assertions

- Assert that a live region is the same node before and after the change (`expect(screen.getByRole('status')).toBe(region)`), then its text. Checking only the final text passes even when the region remounts and is never announced.
- Use `toHaveBeenCalledOnce()` over `toHaveBeenCalledTimes(1)`, and `toHaveBeenCalledWith(…)` over reading `.mock.calls`.
- Assert a CSS-module class by its local name (`toMatch(/fieldLabel/)`), not the hashed output.
