---
name: responsive-design
description: Responsive (mobile and desktop) layout workflow for DIAL front-end apps — mobile-first authoring with the mobile/desktop Tailwind variants, Figma frames with separate mobile and desktop variants, and a Playwright audit of a running app for horizontal overflow, small touch targets, RTL, and console errors at several widths. Use when a UI change must work on phones and desktops, when reviewing a change for mobile parity, or when asked to check responsiveness.
argument-hint: '[url or page to audit]'
---

# Responsive design

DIAL apps render on mobile and tablet (≤1279px) and desktop (≥1280px). Author **mobile-first**: base classes describe the smallest supported viewport, and desktop overrides go under `desktop:`.

Adapted from ai-dial-chat's `responsive-design` skill.

## Breakpoints

The DIAL Tailwind theme (`src/styles/tailwind-theme.css`, a copy of ai-dial-chat's `tools/tailwind/theme.css`) defines these custom variants:

```css
@custom-variant mobile (@media (max-width: 1279px)); /* phones and tablets */
@custom-variant desktop (@media (min-width: 1280px)); /* laptops and monitors */
@custom-variant phone (@media (width < 768px));
@custom-variant tablet (@media (768px <= width < 1280px));
@custom-variant tablet-up (@media (min-width: 768px));
```

| Prefix        | Range       | When to use |
| ------------- | ----------- | ----------- |
| _(no prefix)_ | always      | mobile-first base, the smallest layout |
| `mobile:`     | ≤1279 px    | overrides that apply only to mobile and tablet |
| `desktop:`    | ≥1280 px    | overrides from desktop up |
| `phone:`      | <768 px     | only when the design has a distinct phone layout |
| `tablet:`     | 768–1279 px | only when the design has a distinct tablet layout |
| `tablet-up:`  | ≥768 px     | only when the design has a distinct tablet layout |

`mobile:` and `desktop:` are the default pair; reach for the phone and tablet variants only when a design frame calls for them.

- Do not use Tailwind's default `sm:` / `md:` / `lg:` / `xl:`. They still exist in Tailwind's default theme but are not part of the DIAL convention.
- Do not use `small_tablet:`, `large_tablet:`, `large_desktop:`: they are not defined, and Tailwind silently drops classes that use them.
- Do not add arbitrary `min-[820px]:` queries.
- If the project defines additional scoped variants, follow its own documentation for where they are allowed.

## Tailwind variants versus a JS hook

**Default: Tailwind variants.** They avoid first-paint flicker and keep layout decisions in markup.

```tsx
<aside className="hidden desktop:block">…</aside>
<div className="flex flex-col gap-4 desktop:flex-row">…</div>
```

**Escape hatch: a media-query hook**, only when:

- different subtrees must mount per breakpoint (drawer versus persistent sidebar) and a CSS `hidden`/`block` swap would still mount both;
- an effect or handler must branch on viewport size (focus, virtualization row count);
- a third-party component takes a prop that toggles its mobile layout.

Use the project's hook: `useIsMobile` from `@epam/ai-dial-chat-shared` in apps that depend on it, or an app hook built on the same 1280px boundary. Never read `window.innerWidth` or call `window.matchMedia` directly in components. When a component branches on the hook, its tests cover each branch by mocking the hook or `matchMedia`.

## Mobile-first checklist

- [ ] Base classes describe the mobile layout; overrides target larger viewports.
- [ ] Touch targets are at least 44×44 CSS px on mobile. Standard kit buttons already expose a 44px target (`dial-kit-enhanced-target`); small kit variants are documented 24px exceptions; hand-made controls need explicit sizing.
- [ ] No horizontal scroll at 360px.
- [ ] Long text wraps (`wrap-break-word`, `min-w-0` on flex children) instead of overflowing.
- [ ] Popups, dropdowns, and menus are reachable and dismissable by touch; no hover-only affordances.
- [ ] Inputs use the right `type` / `inputmode` so mobile keyboards match.
- [ ] Sticky and fixed elements account for mobile browser chrome (`dvh` / `svh` over `vh` where relevant).
- [ ] Layout uses logical properties and works in RTL.
- [ ] New strings fit at 360px without truncating essential actions, including a long translation (about 1.5× the English length).
- [ ] One element owns each scroll: no nested scroll areas that trap touch or wheel scrolling, and open menus and dialogs scroll inside themselves.
- [ ] When the layout switches at a breakpoint, check just below and just above it, not only a phone and a wide desktop.

## Figma alignment

When the design has separate mobile and desktop frames:

1. Fetch **both** frames before writing code; never implement one without inspecting the other.
2. If only desktop is provided, ask before deriving a mobile version.
3. Map frame sizes to the named bands: 360/375/390/768/820/900 → `mobile`, 1280 and wider → `desktop`. Only when the design has a separate tablet frame (768/820) that differs from the phone one, map it to `tablet:` and the phone frames to `phone:`.
4. List the divergences (drawer versus sidebar, stacked versus horizontal toolbar, hidden sections) first; they decide whether a hook is needed.

## Audit a running app

Run the audit only when the user asks to check responsiveness, or as the final check of a layout change you made. Scope it to what the user names, or to the screens the current change touches.

1. Start the app (`npm start`) and note the URL of the screen under review.
2. Run the script that sits next to this file, from the project root:

   ```sh
   node "${CLAUDE_SKILL_DIR}/audit.mjs" <url> --widths 360,900,1280,1920 --out <scratch dir> [--rtl] [--wait-for "<text on the screen>"]
   ```

   It saves one full-page screenshot per width (and per direction with `--rtl`) and lists horizontal overflow (elements past the viewport edge that no fitting ancestor clips with `overflow` hidden, clip, auto or scroll, plus the page's own sideways scroll), touch targets under 44px at mobile widths (honouring the kit's pointer-target utilities), and console errors.
   - Playwright must be resolvable from the project (`npm install -D playwright`, after asking), or pass `--playwright <path>` to an installed copy. Browsers: `npx playwright install chromium`, or an installed Chrome or Edge.
   - Screens behind sign-in: pass a Playwright `--storage-state` file. If a Playwright MCP server is available, you can instead open a visible browser, ask the user to sign in, and inspect the same widths with its resize, screenshot, and evaluate tools.
   - Dark theme: when the app uses the DIAL theme recipe (`DialThemeProvider` from dial-design or from create-app's theme templates, or DIAL Chat's own), audit `<url>?theme=dark` (append `&theme=dark` if the URL already has a query) into a separate `--out` folder and check that nothing disappears or keeps a light colour.
3. **Look at every screenshot** (read the PNG files). A blank or half-rendered frame is a failure, not a pass.
4. Verify each candidate in the code before reporting it. Content inside a scrollable or clipped region that fits is not listed, so check the screenshots for clipped text or controls cut off by such a region; a "small target" may be an inline text link (exempt under WCAG 2.5.5).
5. Report findings grouped by width, with screenshot paths and the fix for each.

The `--rtl` pass flips `dir` on the document without translating text. It catches physical-direction utilities (`ml-*`, `left-*`, `text-left`) and icons that should mirror; it is not a substitute for testing a real RTL locale.

## Verification

- Exercise the change at 360 and 900 (mobile and tablet) and at 1280 and 1920 (desktop). When it uses `phone:`, `tablet:`, or `tablet-up:`, also check 767, 768, and 1279 (`--widths 360,767,768,1024,1279,1280`), including an open popup or menu crossing each boundary.
- In an app embedded in DIAL Chat, the variants follow the iframe's width: check the widths the host actually gives the frame (a visualizer in a message is usually in the `mobile:` range on a desktop screen).
- Verify interactions work by touch, without hover.
- Run the project's lint and tests for the touched area.
- Say in the report or PR which widths were checked. "Verified on desktop only" is incomplete for a user-facing change.

## Anti-patterns

- `className={isMobile ? 'flex-col' : 'flex-row'}`: use `flex-col desktop:flex-row`.
- Reading `window.innerWidth` in render or effects: use the hook.
- Hiding mobile UI with `display: none` while still mounting heavy subtrees: branch with the hook.
- Authoring desktop-first and resetting under `mobile:`: invert it.
- Implementing a Figma desktop frame without checking for a mobile variant.
