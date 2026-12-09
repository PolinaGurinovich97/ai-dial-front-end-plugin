---
paths:
  - 'src/**/*.ts'
  - 'src/**/*.tsx'
  - 'src/**/*.css'
  - 'src/**/*.scss'
---

# RTL and Arabic support

DIAL apps support Arabic and other right-to-left locales. The resolved i18n language drives `document.documentElement.lang` and `dir` (the app's i18n config sets both on every language change); never hard-code `dir` on elements, and do not read the language in components to decide direction. Adapted from ai-dial-chat's `.claude/rules/rtl.md`.

## Logical over physical

| Physical (not for directional layout) | Logical (required)            |
| ------------------------------------- | ----------------------------- |
| `ml-*` / `mr-*`                       | `ms-*` / `me-*`               |
| `pl-*` / `pr-*`                       | `ps-*` / `pe-*`               |
| `text-left` / `text-right`            | `text-start` / `text-end`     |
| `left-*` / `right-*`                  | `inset-s-*` / `inset-e-*`     |
| `border-l-*` / `border-r-*`           | `border-s-*` / `border-e-*`   |
| `rounded-l-*` / `rounded-r-*`         | `rounded-s-*` / `rounded-e-*` |

In CSS use `margin-inline-start/end`, `padding-inline-start/end`, `inset-inline-start/end`, and `border-inline-start/end`. Physical utilities are fine only for elements that must not flip: full-width overlays (`inset-x-0`), decoration, or an edge pinned with an explicit `rtl:` counterpart.

## Icons and motion

- Mirror icons with left/right meaning (back and forward arrows, navigation chevrons, send, indent): `className="rtl:scale-x-[-1]"`. Never mirror symmetric icons (×, +, gear, up, down).
- When no logical utility fits, use the `rtl:` variant (`rtl:rotate-180`, `rtl:flex-row-reverse`).
- A drawer on the start edge uses `inset-s-0` and a direction-aware hide transform: `ltr:-translate-x-full rtl:translate-x-full`.
- `left-1/2 -translate-x-1/2` centring is direction-agnostic; leave it.

## New locales

Add the messages file with every key from the English one, register it in the i18n config, add it to the language selector, and add RTL language codes to the config's RTL detection. Check long translations at 360px.
