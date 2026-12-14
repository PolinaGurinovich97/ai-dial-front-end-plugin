---
name: build-ui
description: Build or change screens, components, and forms in a DIAL front-end application from a description or a Figma design, with the engineering layer DIAL apps need — i18n, accessibility, RTL, mobile/desktop layouts, tests, iframe host integration — on top of verified Generation 2 @epam/ai-dial-ui-kit components. When the dial-design plugin is installed, its dial-design-vibecode skill owns the visual layer (page pattern, component mapping, its validator) and this skill adds the rest. Dependency or tooling changes belong to the setup skill.
argument-hint: '<what to build, or a Figma link>'
---

# Build DIAL UI

Apply the plugin rules, unless the project ships its own versions in `.claude/rules/`: [UI policy](../../rules/ui-kit.md), [TypeScript](../../rules/typescript.md), [accessibility](../../rules/accessibility.md), [responsive](../../rules/responsive.md), [RTL](../../rules/rtl.md), [loading skeletons](../../rules/loading-skeleton.md), [search highlighting](../../rules/search-results-highlight.md), and [tests](../../rules/tests.md). For an app rendered inside a DIAL host iframe, also apply [embedded-app.md](../../rules/embedded-app.md).

## Division of work with dial-design

The **dial-design** plugin (the designers' plugin, skills `dial-design-vibecode` and `dial-html-prototype`) owns the visual layer:

- DIAL page patterns from the DIAL Chat 2.0 Figma files;
- component mapping through its `kit-lookup.mjs`;
- light and dark themes;
- a validator against the installed kit manifest.

This plugin owns the engineering layer:

- i18n, accessibility, RTL, and responsive layout;
- tests;
- iframe host integration;
- verification.

When the `dial-design:dial-design-vibecode` skill is available in this session, load it and use it for steps 4 and 7a below. Apply everything else here. Where the two disagree, these engineering rules win:

- Text in dial-design patterns and examples is English placeholder copy. Every string still goes through i18n.
- Icons take `stroke={DIAL_KIT_ICON_STROKE}` (the kit token, equal to 1.5), not the literal `1.5`.
- Patterns are desktop layouts. Adapt them mobile-first with the `mobile:` / `desktop:` variants.
- Screenshots come from the responsive audit, which runs on any OS.

Without dial-design, this skill does all of the steps itself: page structure comes from the plugin's own [page patterns](../../patterns/README.md), and component lookups go through the kit's MCP server.

## Workflow

1. **Understand the request.** Identify the screen or component, its user interactions, and its data. For a Figma link, follow the [figma](../figma/SKILL.md) skill to read the design and map it, then continue here. Without a design, work from the description and say so. When the layout differs between mobile and desktop, follow [responsive-design](../responsive-design/SKILL.md).

2. **Write the acceptance criteria.** Before reading code, write down what "done" means as a numbered list: `AC-1`, `AC-2`, and so on.
   - Take them from, in order: the linked issue or ticket (`gh issue view`, or the text the user pasted), an OpenSpec change (`openspec/changes/<id>/`: proposal, tasks, and spec scenarios), the Figma design, and the user's description. Name the sources you used.
   - Each criterion is one observable behavior that a user or the host can check: what they do, and what they then see, or what the app sends. Cover the loading, empty, error, and disabled states, keyboard access, and the mobile layout when the change touches them. "Works correctly" or "looks good" is not a criterion.
   - Mark the criteria you inferred rather than read as *assumed*. List the non-goals and open questions.
   - Show the list. If a criterion is assumed, or an open question changes the behavior, ask before implementing. Otherwise continue. Steps 6 and 8 use this list.

3. **Read the surroundings.** Find the nearest existing feature, component, and test in this application and follow its structure, naming, data-loading pattern, and i18n setup. Check the installed `@epam/ai-dial-ui-kit` version in `package.json`.

4. **Map the screen to kit components before coding.**
   - *With dial-design*: follow its Setup Check and Component Mapping Plan. Start a new screen from the closest DIAL page pattern, map every element to a 2.0 component, and check props with its `info` command. Add to the plan which strings become i18n keys and how the layout adapts to mobile.
   - *Without dial-design*: for a new screen without a design, pick the closest of the plugin's [page patterns](../../patterns/README.md) by layout and keep its structure and components. Then, for each main control, call the `ai-dial-ui-kit` MCP server. Use `searchEntity` to find candidates, then `getEntityDetails` for the chosen component's props and example. Prefer Generation 2 components (exported without the `Dial` prefix). If the MCP server is not available, say so, read the installed type declarations in `node_modules/@epam/ai-dial-ui-kit/dist/src` instead, and suggest the setup skill to register the server.
   - Either way, record each decision as a kit component, a composition of kit components, or a capability gap, and handle gaps as the decision table in the UI policy says. Keep the plan short and proceed when implementation was requested.

5. **Implement.** Build the requested interaction with its loading, empty, error, and disabled states.
   - Every visible string and accessible name goes through i18n, using the project's key convention (in new DIAL apps, an `I18nKey` enum member, never a string literal passed to `t()`). Add new keys to the locale file and the key enum in the same change.
   - Colors, typography, and spacing come from theme utilities, `dial-*-text` classes, and kit tokens. Do not add hex values, arbitrary font sizes, `dark:` classes, or styles chosen by theme; every screen must work in light and dark.
   - Use `mergeClasses` from the kit for conditional classes, Tabler icons with `DIAL_KIT_ICON_STROKE`, logical properties (`ms`/`me`, `ps`/`pe`, `inset-s`/`inset-e`) for direction, the `mobile:` / `desktop:` variants for layout bands (`phone:` / `tablet:` only when the design has a distinct phone or tablet layout), built-in `Grid`/`Dropdown` loading or kit skeletons with `useSkeletonTiming` for loading, `overlayRole` on a `Dropdown` whose overlay is not plain menu items, and `Highlight` for search matches.
   - Keep data fetching, routing, and host communication in services, hooks, or providers; presentational components receive values and callbacks.

6. **Test.** Add or update co-located `.spec.tsx` tests for the behavior you changed, as the tests rule describes: role/name queries, `userEvent`, keyboard paths, loading/error states, fake timers for delayed UI, and kit mocks that keep `LiveRegion` real.
   - Every acceptance criterion gets at least one test that fails if the criterion breaks. Assert the visible result, the callback arguments, or the request sent, not only that the component rendered. A criterion that only a person can check, such as a visual detail, goes to the responsive audit or a named manual check instead.
   - For a bug fix, write the test first and watch it fail on the unfixed code.
   - Do not weaken an assertion, skip a test, or change an expected value just to turn a failing test green. Either fix the code, or report the conflict between the test and the criterion.

7. **Verify.** Run the project's typecheck, lint, and tests for the touched area, using the scripts in `package.json`. Then:
   - a. *With dial-design*: run its validator (`validate.mjs`, as its skill describes) and fix every error.
   - b. Run the [ui-kit-review](../ui-kit-review/SKILL.md) and [i18n-strings](../i18n-strings/SKILL.md) scanners on your changes and resolve the verified hits.
   - c. In an app with an `e2e/` folder, add an end-to-end test when the change adds a user flow that crosses a page load, a navigation, or the BFF ([standalone profile](../../profiles/standalone.md#testing)), or, in an embedded app, touches host communication: the bridge, a save handler, readiness, data the host sends ([embedded profile](../../profiles/embedded.md#testing)). Run `npm run test:e2e`.
   - d. For a visual change, run the [responsive audit](../responsive-design/SKILL.md#audit-a-running-app) against the running app: 360px and 1280px at least (plus 767 and 768 when you used `phone:` / `tablet:`), with `--rtl` when text direction matters, and again with `?theme=dark` when the app uses the DIAL theme recipe. Look at the screenshots and report what you checked.

   A failed check stays visible in the report; fix it within scope rather than suppressing it.

8. **Report** what changed, the pattern followed (if any), the kit components used and any capability gaps, verification results, and anything not verified. Start with the acceptance criteria table:

   | Criterion | Status | Code | Proof |
   | --- | --- | --- | --- |
   | AC-1 Saving with an empty name shows the error under the field | Met | `NameForm.tsx` | `NameForm.spec.tsx`: "shows the required error when Save is clicked with an empty name" |

   Status is *Met*, *Partial*, or *Not done*. Proof is a test file with its `it` name, or the check that showed it (an audit screenshot, a manual step). Do not mark a criterion *Met* without proof. Put the same table in the pull request description under an "Acceptance criteria" heading, where the review skill reads it.

## Boundaries

- Do not install, upgrade, or reconfigure packages as a side effect of a UI change; use the setup skill for that.
- Do not expand the task into unrelated legacy cleanup. Mention legacy `Dial*` usage you notice nearby as a separate follow-up.
- When asked only to review UI, make no changes and use the review skill instead.
- For a throwaway HTML mockup, use dial-design's `dial-html-prototype`, not this skill. Without dial-design, say that mockups need that plugin.
