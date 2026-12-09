---
paths:
  - 'src/**/*.tsx'
  - 'src/**/*.css'
  - 'src/**/*.scss'
---

# Responsive layout

Author mobile-first with the DIAL theme's variants: base classes describe the smallest viewport, `desktop:` (≥1280px) adds larger layouts, and `mobile:` (≤1279px) holds mobile-only overrides. The theme also defines `phone:` (<768px), `tablet:` (768–1279px), and `tablet-up:` (≥768px); use them only when the design has a distinct phone or tablet layout. Do not use Tailwind's `sm:`/`md:`/`lg:`/`xl:`, undefined prefixes such as `small_tablet:`, or arbitrary `min-[…]:` queries.

Prefer CSS layout and the variants. Use the project's media-query hook (`useIsMobile` or an equivalent on the same 1280px boundary) only when different subtrees must mount or an effect must branch on viewport size; never read `window.innerWidth` or call `window.matchMedia` in components. Write `flex-col desktop:flex-row`, not `isMobile ? 'flex-col' : 'flex-row'`.

No horizontal scroll at 360px; long text wraps (`wrap-break-word`, `min-w-0` on flex children); use `dvh`/`svh` for full-height mobile layouts. Target size and hover parity follow the accessibility rule. Avoid truncating essential actions, and test long labels, loading, error, and empty states. When a Figma design has mobile and desktop frames, implement both; when it has only desktop, ask before inventing mobile.

In an app embedded in DIAL Chat, the variants respond to the iframe's width, not the browser window's: a visualizer inside a message is usually in the `mobile:` range even on a desktop screen.

Verify both sides of the 1280px boundary when changing navigation or layout, and name the widths you checked (360, 900, 1280, 1920). The responsive-design skill has the full workflow and an audit script.
