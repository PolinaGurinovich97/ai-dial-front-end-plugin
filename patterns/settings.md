# Settings

Preferences, integrations, permissions: anything the user configures for the app rather than for one item. DIAL Chat's settings and extensions follow it: a large popup over the app, not a page.

## Structure

```text
Popup  size Lg; full width on mobile
├─ header      "Settings" · close
└─ body        two panes on desktop
   ├─ section rail   list rows: General · Appearance · Extensions …  (current row highlighted)
   └─ section form   FormSection × n for the current section
```

## Components

| Part | Kit component | Notes |
| --- | --- | --- |
| Container | `Popup` | `size={PopupSize.Lg}`, `header`, `onClose`. |
| Section rail | list rows as plain buttons (see the [README](README.md#plain-layout-where-no-component-exists)), or vertical `Tabs` (`TabOrientation`) | The current section has `aria-current` or is the selected tab. |
| Groups | `FormSection` | |
| Settings | `Switch` for on/off that applies at once; `Select` for one of many; `RadioGroup` when every option needs a description | |
| Theme | `Select` with Light, Dark, and System | Wired to `useDialTheme().setMode`; the options' labels go through i18n. |
| Integrations | `CardShell` rows with `EntityIdentity` and a `Switch` or a connect button | |

## Layout and behaviour

- Desktop: the rail is about 240px wide (`desktop:w-60 desktop:shrink-0`) and the form fills the rest; each scrolls on its own.
- Mobile: the rail is the first screen; choosing a section shows its form with a back button (`onBack` on the `Popup`).
- Settings apply at once and need no Save button, unless one of them is expensive or destructive; then that section gets its own Save, or a `ConfirmationPopup`.
- A setting that fails to apply returns to its previous value and shows a `Notification` in its section.
