# React refactoring heuristics

Each heuristic names a smell, the evidence that confirms it, and the refactoring that removes it. Report with the smell id. Repository rules (`AGENTS.md`, `.claude/rules/`) override anything here.

## Components

- `mixed-responsibilities`: a component fetches or subscribes, derives data, holds UI state and renders several visual regions. Evidence: more than one reason to change, for example a data-source change and a layout change touch the same file. Fix: one container (or a hook) that owns data and state, and presentational components that receive data and callbacks (`onEvent` props, `handleEvent` locals). Keep the container thin.
- `inline-subcomponent`: a PascalCase function declared inside another component body, or a second exported component in the same file that other screens could reuse. Evidence: the inner component closes over the parent's state, or JSX blocks repeat with different props. Fix: extract to its own file under the owning area with an explicit `interface Props`; move state down to the lowest common owner.
- `long-render`: the returned JSX spans more than roughly 80 lines or nests conditionals three levels deep. Fix: name the regions (`<Header/>`, `<EmptyState/>`, `<Rows/>`), extract early-return branches for loading, error and empty states.
- `prop-drilling`: the same prop is forwarded through two or more components that do not use it. Fix: compose children at the top, move state to where it is used, or introduce a narrow context only for truly cross-cutting data (session, theme, locale).
- `boolean-prop-explosion`: three or more boolean props that steer variants. Fix: a string enum variant prop or separate components.
- `over-memoization` / `under-memoization`: `useMemo`/`useCallback`/`React.memo` without a measured render concern, or expensive derivations recomputed in every render inside a hot list. Fix: remove the ritual wrappers; memoize only the demonstrated hot spot and say which.

## Hooks and state

- `missing-hook`: a component holds two or more pieces of state plus an effect that ties them together (loading flags, abort controllers, polling, resize or media listeners, URL params). Fix: lift into `useX` in the owning area (`src/<area>/useX.ts`), return a named state object, keep the component declarative. One hook, one concern.
- `duplicated-hook-logic`: the same `useEffect` + `useState` choreography appears in several components (fetch with cancellation, debounce, focus management). Fix: a shared hook under the owning or the app folder with a test.
- `effect-derived-state`: `useEffect` copies props or other state into state that could be computed during render. Fix: derive it inline or with `useMemo`; keep effects for synchronisation with external systems.
- `effect-without-cleanup`: subscriptions, timers, listeners or in-flight requests without cleanup or abort. Fix: return a cleanup, use `AbortController`, or move to the shared hook that already handles it.
- `state-too-high` / `state-too-low`: state kept in a page though one widget uses it, or duplicated in siblings that must agree. Fix: move it to the lowest common owner.
- `unstable-dependencies`: objects or arrays created in render and used as effect dependencies, or dependency arrays silenced with lint disables. Fix: stable references from hooks, primitive dependencies or a reducer.
- `async-in-render`: promises started in render, unhandled rejections, or missing error states. Fix: a resource hook with loading, error and data states.

## Reuse and duplication

- `duplicated-view-model`: two mappers or formatters turn the same API payload into near-identical shapes (dates, money, percentages, display names). Fix: one pure module (`<topic>-view-model.ts` or `format-*.ts`) with unit tests, consumed by both.
- `copy-pasted-jsx`: the scanner's repeated line blocks are JSX regions with different data. Fix: one component with a props interface; keep variants to a string enum.
- `parallel-constants`: the same literal (route path, storage key, breakpoint, timeout) spelled out in several files. Fix: one exported constant in the owning module.
- `utility-sprawl`: helpers that do the same thing under different names across folders. Fix: merge into the owning utility file; keep the kebab-case filename.

## Boundaries and structure

- `boundary-leak`: a presentational component imports from `api/`, calls `fetch`, reads `import.meta.env`, `window.location` or storage, or knows backend paths. Fix: move it to a service/provider/hook at the application edge; the component receives data and callbacks.
- `misplaced-module`: a file whose imports and importers all live in another folder, a hook under `components/`, a type-only module next to a page, a test far from its source. Fix: move it to the owning area and keep co-located tests (`tests/` subfolder where the repository uses one).
- `god-folder`: a folder with many unrelated files or a `utils` catch-all. Fix: group by feature area (`components/<area>/`, `<area>/use*.ts`, `<area>/*-view-model.ts`), one index per area only if the repository already uses barrels.
- `circular-dependency`: A imports B imports A, usually through barrels; the scanner lists the groups with one example path each. Fix: move the shared type or constant to a leaf module.
- `dead-module`: a file nothing imports, or an export nothing uses. Confirm with a grep for the symbol before reporting; entry points, test helpers and type declarations are not dead.

## Text, accessibility and tests

- `hard-coded-text`: JSX text or `aria-label`/`title`/`placeholder` values not routed through the i18n function. Fix: keys in the application i18n files; check both visible text and accessible names.
- `directional-css`: physical spacing or alignment (`ml-`, `pl-`, `text-left`) where the repository requires logical properties. Fix: logical utilities and mirrored directional icons.
- `untested-branch`: a module with branches (error, empty, cancelled, keyboard) and no co-located spec, or a spec that asserts implementation details. Fix: a characterization test first, by role, name and visible text, with user events; only then refactor.
- `test-duplication`: setup repeated across specs. Fix: a small shared render helper under the test folder.

## Ranking

Order themes by cost times frequency: files changed often (git churn) rank first, then shared code that blocks several teams, then isolated large files. Within a theme, the first step is whichever restores a safety net. Prefer several small steps, each verifiable by the repository scripts, over one sweeping move.
