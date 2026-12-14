---
name: verify
description: Verify a finished or existing DIAL front-end application, or some of its screens, against its requirements and designs (Figma, images, or HTML prototypes), also when the story is thin and when there are no designs. Turns the spec, ticket, or description into acceptance criteria, marking what it had to assume, walks each one through the running app in a browser, compares every screen with its design at the same width, or without one with the closest DIAL page pattern, the DIAL rules, and the app's other screens, runs the layout, accessibility, UI-kit, and i18n checks, and reports a criteria table and a screens table with proof for every row. Use when asked to test, QA, or check an app or a screen against a spec or a design. To review a diff or pull request use review; to build or fix screens use build-ui. Does not change the app.
argument-hint: '[spec, ticket, or file] [figma.com URLs] [app URL]'
---

# Verify an app against its requirements and designs

This checks what the running app does and how it looks against what was asked for. It does not read a diff: [review](../review/SKILL.md) does that. It changes no source, configuration, or dependency. It writes only throwaway scripts, screenshots, and the report, all in a scratch folder outside the project.

Read the profile that matches the app first: [standalone](../../profiles/standalone.md) or [embedded in DIAL Chat](../../profiles/embedded.md). Then read the project's own instructions (`CLAUDE.md`, `AGENTS.md`, `.claude/rules/`).

## 1. Settle the inputs

Take what `$ARGUMENTS` and the conversation give. Ask once, in one message, only for what is missing:

- **Requirements, however thin.** The linked issue (`gh issue view`) with its comments and linked issues, a ticket the user pastes, a spec file, an OpenSpec change (`openspec/changes/<id>/` or `openspec/specs/`), or a description. A one-line story is enough to start: [section 2](#2-write-the-criteria-and-the-screen-list) fills the gaps. With no requirements at all, the functional pass checks only the general criteria of section 2, and the report says so.
- **Designs, if there are any, in any of these forms:** `figma.com` links to the frames, the page, or a prototype (reading them needs the Figma MCP server); images (PNG, JPG, a PDF export, or a screenshot pasted into the conversation); or an HTML prototype (a file, a folder, or a URL), such as the ones dial-design's `dial-html-prototype` skill makes. Note which screen and width each one shows. Do not wait for designs: without them, the design pass checks the screens against the references in [section 4](#4-design-pass), and the report says that no design was available.
- **Scope.** The whole app or the named screens and flows. For a large app, propose the screens and confirm them.
- **The running app.** A URL the user gives, or start it with the project's own script (`npm start`). Note the process so you can stop it at the end.
  - An embedded app runs inside a host. Use the fake DIAL Chat host when the app has it (`npm run start:host`, added by create-app or [setup](../setup/SKILL.md#end-to-end-tests-the-fake-dial-chat-host-and-ci)): its message log shows what the app sends, and its controls stand in for DIAL Chat's Save, Preview, data, and theme. Without it, use a DIAL Chat deployment the user names. Opening the app directly, outside a host, shows only its standalone fallback.
  - **Sign-in.** If screens sit behind sign-in, use a Playwright storage-state file the user gives. If a Playwright MCP server is available, you can instead open a visible browser and ask the user to sign in there. Never ask for a password, and never type one.
- **Data.** Ask which account and data may be changed. Without an answer, do not create, edit, delete, publish, or share anything on a real backend. Check those criteria only up to the last step that changes nothing, and mark them *Blocked*.

## 2. Write the criteria and the screen list

**Acceptance criteria.** Write them as build-ui does ([step 2](../build-ui/SKILL.md#workflow)): `AC-1`, `AC-2`, … Each one is one observable behavior: what the user or the host does, and what they then see, or what the app sends.
- Name the source of each criterion. Mark the ones you inferred as *assumed*.
- Cover what the requirements imply even where they are silent: the loading, empty, error, and disabled states, validation, keyboard access, the mobile layout, RTL, and the dark theme when the app has themes.
- For an embedded app, add the host contract of its role from the embedded profile: the handshake, an answer to every save, readiness, validity, dirty state, and data acknowledgements.

**When the story is thin or vague**, do not stop, and do not take what the app does now as the requirement.
- Read everything around the story: comments, linked and parent issues, the epic, the design, the PR that built the feature, and its acceptance-criteria table if it has one.
- Turn vague wording into checkable criteria: "fast", "user-friendly", or "like in Chat" each become one concrete behavior. Mark each such criterion *assumed* and say what it was derived from.
- Fill the gaps from general criteria that hold for every DIAL screen whatever the story says: the four data states, validation messages next to the field, keyboard access, no layout break at 360px, RTL, the dark theme, no console errors, and texts through i18n. Mark them *general*.
- Take a criterion from similar features only when the story points to them ("same as the toolset editor") or the app's other screens all do it one way. Mark it *assumed* and name the feature.
- What the app does now can only become an *observed* criterion: it is recorded, not judged. Use it when the user wants a baseline before changes.
- Ask at most five questions, those whose answer changes what counts as correct. Offer a proposed answer for each, and go on with that answer until the user replies.

The kind of each criterion (*stated*, *assumed*, *general*, *observed*) is a column of the criteria table in the report.

**Screens.** Number them `S-1`, `S-2`, … Give each one its route or the steps that reach it, the state it shows (default, empty, error, open dialog), and its reference: the Figma frames by width with their node ids, or, without a frame, the reference [section 4](#4-design-pass) picks for it. Map frame widths as [responsive-design](../responsive-design/SKILL.md#figma-alignment) does. When a screen has a desktop frame only, check the mobile width against the rules, not against a drawing.

Show both lists. Ask about assumed criteria and open questions that change what counts as correct. Go on with the rest.

## 3. Functional pass

For each criterion, find the proof in this order. Stop at the first one that holds.

1. **An existing test.** Look for a test that covers the criterion in `e2e/` and in the unit specs. Read it with review's rules for [proving tests](../review/SKILL.md#prove-the-tests): it counts only if it would fail when the criterion breaks. Run it, together with the rest of its suite: `npm run test:e2e`, the unit tests. A failing test is a finding about the app unless the failure is in the test setup: say which.
2. **A walk-through in the browser.** Drive the app as a user would: open the screen, click, type, wait for the result. With a Playwright MCP server, use its tools. Otherwise write a short Playwright script in the scratch folder and run it with the project's Playwright, resolved as `../responsive-design/audit.mjs` resolves it. Record the steps, what you saw, and a screenshot at the moment that proves it.
   - Find elements by role and accessible name, as the tests do. An element that can only be reached through a CSS selector or by position is an accessibility finding in its own right.
   - For error and slow states, make the backend fail or stall with `page.route` in the script: a 5xx, an aborted request, a delay. Do not stop a real service.
   - For an embedded app, read the fake host's message log, or the `postMessage` traffic, to prove what the app sent.
3. **Only a person can check it.** For example, the meaning of a text or the feel of an animation. Mark it *Needs a person* and say what to look at.

Status per criterion:
- *Met*: proven by a test or a walk-through.
- *Partial*: some cases work and others do not; name the failing ones.
- *Not met*: the app does something else. Against an *assumed* criterion, this is a *Requirement question*, not a defect, unless a rule or a general criterion also fails.
- *Blocked*: the check would change real data, or the screen cannot be reached. Say why.
- *Needs a person*: as in item 3.

## 4. Design pass

Each screen is compared with the best reference it has. Take the first that exists:

1. **Its design**, in whatever form it came: Figma frames, an HTML prototype, or images. The steps below.
2. **An approved earlier version**: screenshots, a deployed environment, or a git ref the user names as correct. Capture it and the app in the same state and width, and compare them with the same checks. A difference is a defect only if the requirements did not ask for it.
3. **The closest DIAL page pattern**: dial-design's patterns through its `dial-design-vibecode` skill when it is installed, otherwise the plugin's [page patterns](../../patterns/README.md). Pick it by layout, as the patterns index says. Check the structure, the kit components the pattern names, the heading row, the gutters, the overlays, and the states, plus "What every DIAL screen keeps". When nothing fits, say so and use only the next item.
4. **The DIAL rules and the app itself**: the [UI policy](../../rules/ui-kit.md) for components, tokens, and typography, the [responsive](../../rules/responsive.md), [RTL](../../rules/rtl.md), and [loading-skeleton](../../rules/loading-skeleton.md) rules, and consistency with the app's other screens. The same element (heading row, empty state, form field, dialog) should look and behave the same on every screen, so capture the screens side by side at the same width.

Without a design, a deviation from items 3 and 4 is not automatically a defect. Report it as a *Defect* only when it breaks a rule (a hard-coded colour, a hand-made control the kit ships, a missing state, a broken layout) or the screens disagree with each other. A layout that merely differs from the pattern is a *Design question*. Every screen row in the report names the reference it was checked against.

For each screen and each of its frames (a Figma frame, a prototype page at one width, or one image):

1. **Read the frame.** What it can tell you depends on its form:
   - **Figma:** `get_screenshot` for the picture, `get_design_context` for its structure, text, components, and values, and `get_variable_defs` for the tokens it uses. Parse URLs as the [figma](../figma/SKILL.md#1-fetch-the-design) skill does; a `figma.com/proto/` link carries the same file key and node id.
   - **HTML prototype:** open it in the same browser as the app, at the same widths and in the same state, and screenshot both. A single-file prototype opens as a `file://` URL. If it loads scripts or styles from its folder and does not render that way, serve the folder with a static server the project already has (`npx vite <folder>` when the project has Vite), and ask before installing one. A prototype that loads the kit stylesheet from a CDN needs network access.
     - Read its DOM as well as its picture: the text, the structure, and the computed styles of the elements you compare. A prototype built with the kit's markup and classes (`dial-*`) names the kit component each element stands for, so map them to the app's components directly.
     - Click through it to reach the states it shows: an open dropdown, a dialog, a validation error.
     - Resize it: a prototype with one fixed width has no mobile design, so check the mobile width against the rules.
     - It is a picture of the result, not of the code: hand-made markup in a prototype never requires hand-made markup in the app.
   - **Image:** read it (open the file, or look at the pasted picture). Work out its CSS width: an export at 2x is twice the frame's width, so a 2560px image of a desktop screen is a 1280px frame. Ask when you cannot tell. An image has no structure and no token values, so read text and layout from the picture. Never sample hex colors from it: compression and scaling change them. Compare a color only by its role (the primary button's background, secondary text), and check the app's computed style against the DIAL token for that role.
2. **Capture the app** in the same state at the frame's width. For several screens, `node "${CLAUDE_SKILL_DIR}/../responsive-design/audit.mjs" <url> --widths <frame widths> --out <scratch dir>/<screen id> --wait-for "<text on the screen>"` gives the screenshots together with the overflow, touch-target, and console findings. States behind clicks need the walk-through script or the MCP browser. If the frame is dark, capture the app with `?theme=dark`.
3. **Compare and record each difference.** This is a visual comparison, not a pixel diff. Check, in this order:
   - **Structure and layout:** regions, their order, alignment, what is visible or hidden at this width, wrapping, and the scroll region.
   - **Content:** text, labels, placeholders, icons, and empty-state copy. Find the app's text through the English messages file before calling it wrong; a translated string that differs from the drawing is a copy finding, not a layout one.
   - **Components:** the kit component that matches each design element, its variant, and its size. A kit component that draws a detail differently from the frame is *Deliberate*, not a defect.
   - **Tokens:** colors, typography, radius, and spacing. Read the computed style of the element in the browser and compare it with the frame's variable, or with the prototype element's computed style, never with a raw hex value. From an image, compare sizes and spacing only roughly, by eye. A spacing difference counts when it changes the layout or is more than one spacing step.
   - **States** the frame shows: hover, focus, selected, disabled, error.
4. **Classify** every difference:
   - *Defect*: the app is wrong.
   - *Deliberate*: a kit component, a DIAL rule (mobile-first, the 44px touch target, logical properties), or an earlier decision explains it. Name the reason.
   - *Design gap*: the frame is missing a state or a width, or contradicts the requirements or another frame. It is a question for the designer.
   - *Design question*: without a design, the screen differs from the pattern or the app's other screens in a way no rule settles. Someone who owns the design decides.
   - *Needs a person*: you cannot tell from the picture.

## 5. Quality checks

Run these on the screens in scope. They find candidates; read the screenshot or the code before reporting one.

- **Responsive and RTL:** the audit at `360,900,1280,1920` and with `--rtl`, as [responsive-design](../responsive-design/SKILL.md#audit-a-running-app) describes, plus `?theme=dark` when the app has themes. Look at every screenshot.
- **Accessibility:** when `@axe-core/playwright` is in the project, run axe on each screen with the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, as `e2e/support/checks.ts` does. Inside a host, run it on the app's frame only. Also check keyboard access along the flows of section 3: every action can be reached with Tab and triggered with Enter or Space, focus stays visible, and dialogs trap focus and return it when they close. Without axe, say that only the keyboard and the [accessibility rules](../../rules/accessibility.md) were checked.
- **UI kit:** the [ui-kit-review](../ui-kit-review/SKILL.md) pass with `--all`, limited to the source of the screens in scope.
- **Text:** the [i18n-strings](../i18n-strings/SKILL.md) scanner on the same source.

## 6. Report

Write `verify-report.md` in the scratch folder, next to the screenshots, and link each screenshot by its path. In the reply, give the summary, both tables, and the blocking findings, with the full path of the report.

1. **Summary:** the scope, the sources used, whether designs were available, the app URL and its version or commit, the widths, themes, and directions checked, and counts per status. Say plainly how much of the result rests on *assumed* criteria and on references other than a design.
2. **Criteria:**

   | Criterion | Kind | Status | Proof | Finding |
   | --- | --- | --- | --- | --- |
   | AC-1 Saving with an empty name shows the error under the field | stated | Met | `e2e/settings.spec.ts`: "shows the required error" | |
   | AC-2 The list shows an empty state with a Create button | assumed: browse-list pattern | Not met | walk-through, `s-2-empty-360.png` | Q-1 |
   | AC-3 No layout break at 360px | general | Not met | audit, `s-1-360.png` | F-1 |

3. **Screens:**

   | Screen | Width | Reference | Result | Differences |
   | --- | --- | --- | --- | --- |
   | S-1 Settings | 360 | Figma `12:345` | Differs | F-2 (Defect), D-1 (Deliberate: kit `Select` chevron) |
   | S-2 Toolsets | 1280 | Pattern: browse list | Differs | Q-2 (Design question: no heading row) |

4. **Findings**, numbered `F-1`, `F-2`, … and sorted by severity:
   - **Blocker:** a core flow fails, data is lost or exposed, the host contract is broken, or the app crashes.
   - **Major:** a criterion is not met, a screen differs in structure or content, an accessibility failure at WCAG A or AA, or broken layout at a supported width.
   - **Minor:** token, spacing, or copy differences that do not change the layout or the meaning.

   Each finding gives the steps to reproduce or the screen and width, what was expected and its source (the criterion, the frame, the pattern, or the rule), what happened, the screenshot, and, when you found it, the code location as `file:line`.
5. **Questions**, numbered `Q-1`, `Q-2`, … and kept apart from the findings, because nobody can call them defects until they are answered:
   - for the product owner: *Requirement questions*, the questions of section 2 with the answer that was assumed, and the wording in the story that was too vague to check;
   - for the designer: *Design gap* and *Design question* items.

   Write each one so it can be pasted into the ticket: what the app does now, the screenshot, and the decision needed.
6. **Not verified:** each criterion or screen you could not check, and why: Blocked, no reference, no access, a tool not available.

Stop the servers you started.

## 7. Next steps

Offer these, and do each one only after the user agrees:

- **Tests for criteria without automated proof.** For a criterion that only a walk-through proved, write an e2e test in `e2e/` with the project's fixtures (`session`, `providers`, the fake host), following the [tests rule](../../rules/tests.md). Each test must fail when its criterion breaks, so run it once against a deliberate break. Without an e2e setup, suggest [setup](../setup/SKILL.md#end-to-end-tests-the-fake-dial-chat-host-and-ci) first.
- **Fixes** for *Defect* findings, through [build-ui](../build-ui/SKILL.md), which turns the finding into an acceptance criterion and its test.
- **Repeating the check** on the same lists after the fixes or the answers to the questions, so the report shows what changed. An answered question turns its *assumed* criterion into a *stated* one, or drops it.
- **Acceptance criteria for the story.** The confirmed criteria, written so they can be added to the ticket, so the next change has better requirements to check against.

An embedded app that passed here still needs one check inside a real DIAL Chat before release: CSP `frame-ancestors`, `ALLOWED_IFRAME_ORIGINS`, and sign-in through the identity provider are not covered by the fake host.
