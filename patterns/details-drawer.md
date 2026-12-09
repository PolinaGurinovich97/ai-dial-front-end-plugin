# Details drawer

The details of one item, opened over the list it came from. DIAL Chat's catalog and toolset details follow it. Use a separate page instead when the item has its own URL that people share, or when the details need more than one screen of editing.

## Structure

```text
SideDrawer  540px from the inline end on desktop; full width on mobile
├─ header          the item's name · headerActions (share, more menu) · close
├─ body            scrolls
│  ├─ identity     EntityIdentity (icon, type, name, version) · Badge status
│  ├─ description  dial-small-paragraph-text
│  ├─ Tabs         optional: Overview · Versions · Usage …
│  └─ sections     label/value pairs, FolderPath, lists of related items
└─ footer          mainButtons: the primary action (Open, Use, Run) · additionalButtons: Edit, Delete
```

## Components

| Part | Kit component | Notes |
| --- | --- | --- |
| Drawer | `SideDrawer` | `open`, `onClose`, `header`, `headerActions`, `footer` or `mainButtons` / `additionalButtons`. Use `onBack` when the drawer shows a nested step (such as a move or a version). |
| Identity | `EntityIdentity`, `Avatar`, `Badge` | |
| Sections | `FormSection` for titled groups; plain `dl` markup for label/value pairs | Labels in `text-secondary`. |
| Tabs | `Tabs` | Only when the details really have separate views. |
| Loading | kit skeletons in the body, timed by `useSkeletonTiming` | The header and footer render at once; only the body waits. |
| Errors | `Notification` in the body, with a retry action | |

## Behaviour

- The drawer takes focus when it opens and returns focus to the card or row that opened it when it closes. The kit handles the focus trap and Escape.
- The open item is in the URL (`?item=<id>`) when the list page is linkable, so a reload or a shared link opens the same drawer.
- A destructive action asks first: a `ConfirmationPopup` over the drawer, or the confirmation inside the drawer with `onBack` (see [dialogs.md](dialogs.md)).
- Mobile: the drawer fills the screen, so its close button is the only way back; keep it visible. Footer buttons stretch to the full width.
