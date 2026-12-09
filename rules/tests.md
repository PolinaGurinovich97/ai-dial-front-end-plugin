---
paths:
  - 'src/**/*.spec.ts'
  - 'src/**/*.spec.tsx'
  - 'src/**/*.test.ts'
  - 'src/**/*.test.tsx'
---

# Tests

Use Vitest and Testing Library. Prefer role/name, label, and visible text queries; use `userEvent` for user interactions. Test observable behavior, not private state or copied implementation details. Give controls real accessible names instead of adding ARIA only to satisfy a test.

Co-locate tests with the source, using a `tests/` subfolder for components when useful. Use `.spec.ts`/`.spec.tsx` for new tests. Use fake timers for deliberately timed behavior and restore timers/mocks between cases. Mock external boundaries, not the behavior under test. Cover meaningful keyboard, loading, error, and cancellation paths for changed interactions.
