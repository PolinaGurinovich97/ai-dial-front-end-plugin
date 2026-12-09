# Editor form

Creating or editing one entity: a toolset, a scheduled task, an application. DIAL Chat's toolset editor, scheduled task form, and Quick App builder follow it. In an app embedded as a Quick App, DIAL Chat owns the Save and Cancel buttons; the form only reports validity and dirty state (see the [embedded profile](../profiles/embedded.md)).

## Structure

```text
<main>  full height, no page scroll: the columns scroll
├─ heading row       Back (GhostIconButton) · title (h1, truncates) · secondary actions
├─ columns           one column on mobile; two on desktop
│  ├─ metadata       FormSection "General": name, description, icon, tags
│  └─ configuration  FormSection × n: the entity's own settings
└─ footer            NeutralButton Cancel · PrimaryButton Save   (standalone apps only)
```

## Components

| Part | Kit component | Notes |
| --- | --- | --- |
| Sections | `FormSection` | `title`, optional `description` and `action` (such as "Add"). One section per topic. |
| Text fields | `Input`, `Textarea` | Each with a visible label (`labelProps`) and an `id`; errors through the field's own error props, not a separate text. |
| Choices | `Select`, `RadioGroup`, `Checkbox`, `Switch` | `Switch` for settings that apply at once, `Checkbox` for values that are saved with the form. |
| Tags | `TagInput` or `Tag` | |
| Selected model or agent | `SelectedEntityCard` | With a change action that opens a picker ([dialogs.md](dialogs.md)). |
| Long instructions | `LazyMarkdownEditor` from `@epam/ai-dial-ui-kit/editors` | Needs the optional `@uiw/react-md-editor` peer; install it through the setup skill. |
| Steps of a flow | `Steps` | Only for a real multi-step flow. |
| Form-level error | `Notification` above the sections | |

## Layout

- Desktop: `desktop:flex desktop:min-h-0`, a metadata column of about 400px (`desktop:w-[400px] desktop:shrink-0 desktop:border-e desktop:border-tertiary`) and a configuration column that fills the rest. Each column scrolls on its own (`overflow-y-auto`).
- Mobile: one column in the order metadata, then configuration; the page scrolls, and the footer stays pinned at the bottom.
- Sections are separated by spacing (`gap-6`), not by panels; use a panel (see the [README](README.md#plain-layout-where-no-component-exists)) only for a group that is visually separate in the design.

## Behaviour

- Validate on blur and on submit, not on every keystroke. The first invalid field takes focus on submit.
- Save is disabled while the form is unchanged or invalid, or shows a loading state while saving. A failed save keeps the user's input and shows the error.
- Leaving with unsaved changes asks first (a `ConfirmationPopup`).
- Every label, placeholder, helper text, and error message goes through i18n.
