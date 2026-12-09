# Dialogs: confirmations and pickers

Short interruptions: confirming a destructive action, picking one or more items, entering one or two values.

## Destructive confirmation

```text
ConfirmationPopup  variant Danger
├─ header        "Delete <name>?"
├─ description   what is lost, and whether it can be undone
└─ footer        Cancel · DangerButton "Delete"   (built in)
```

- `ConfirmationPopup` with `variant={ConfirmationPopupVariant.Danger}`, `header`, `description`, `confirmLabel`, `onConfirm`, `onCancel`. Its `isLoading` shows progress while the deletion runs; keep the dialog open until it ends.
- Name the item in the header and repeat the verb on the confirm button ("Delete", not "OK").
- A failed action keeps the dialog open and shows the error inside it.
- Inside a [details drawer](details-drawer.md), the confirmation may instead be a step in the drawer with `onBack`, when the design shows it that way.

## Picker

```text
Popup  size Md
├─ header   "Add skills" · close
├─ Search
├─ list     selectable rows or CardShell items, with Highlight on the matches
└─ footer   mainButtons: Cancel · PrimaryButton "Add (3)"
```

- `Popup` with `size={PopupSize.Md}`, `header`, `onClose`, and `mainButtons`. The confirm button says what it does and how many items it applies to.
- Rows use `Checkbox` for multiple choice or `Radio` for one; the whole row is the label, so it is a large target.
- No results: `NoDataContent` inside the list. Loading: kit list skeletons (`SkeletonListRows`), timed by `useSkeletonTiming` with `{ delay: 0 }`, because the popup is already open.

## Short input

A `Popup` with `size={PopupSize.Sm}` and one or two fields (rename, create a folder). Enter submits, the first field takes focus, and validation errors show on the field.

## For all dialogs

- Focus moves into the dialog when it opens and returns to the control that opened it when it closes; Escape closes it unless an action is running. The kit handles this.
- On mobile the popups take the full width, and the footer buttons stretch.
- Every header, description, and button label goes through i18n.
