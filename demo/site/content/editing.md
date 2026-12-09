---
description: A cell edits through the kit control for its kind, and a draft is checked against the row's Schema before your code sees it.
---

# Editing

::Example{name="editable"}

## Who keeps the rows

The table never changes your rows. Pass `onEdit`, and it is called with a value that has already passed the column's Schema.

```ts
DataTable({
  rows: model.rows,
  columns,
  state: model.table,
  rowId: (row) => row.id,
  onChange: (state): typeof Message.Type => Message.ChangedTable({ state }),
  onEdit: (edit) => Message.EditedCell(edit),
  view
})
```

An edit has the `rowId`, the `column`, the new `value`, and the `state` with the editor closed. Store both in one update.

`onChange` says its return type here because the table sends two kinds of message. Without it, TypeScript takes the first kind as the only one and rejects `onEdit`.

## Text and numbers

A text or number cell opens an editor. `editor(cell)` says whether the cell is being edited, its draft and its error.

| Part or binding | Goes on |
| :-- | :-- |
| `editButton` | A `<button>` that opens the editor |
| `editInput` | The `<input>`: Enter keeps the draft, Escape drops it |
| `edit(cell)` | The kit's `Input` |
| `editNumber(cell)` | The kit's `NumberField` |

A draft the Schema refuses stays open, and `editor(cell).error` holds the Schema's own message. The example shows it with the kit's `Field`, which ties the message to the input for a screen reader.

## From the keyboard

The example's table is wrapped in `GridNavigation`, so the arrow keys move between cells. Enter or F2 on a cell opens its editor: `GridNavigation` reports the key as `Activated`, and `startEdit` is the message that opens the editor.

```ts
GridNavigation(h, {
  props: { rows: table.visible.length + 1, columns: table.columns.length },
  onEmit: {
    // Row 0 is the header row.
    Activated: ({ row, column }) => {
      const line = table.visible[row - 1]
      const field = table.columns[column]
      return line === undefined || field === undefined
        ? undefined
        : table.startEdit({ row: line, column: field.id })
    }
  },
  view
})
```

`startEdit` gives nothing for a cell that can't be edited, and for a yes/no or date cell, which has no editor to open.

For those cells, pass the switch, the date input or the select through `GridNavigation`'s `control` part, with the cell's row and column. Enter or F2 on the cell then moves focus to that control, and Escape comes back to the cell.

`control` also takes the control out of the Tab order, so the grid stays one Tab stop and Tab moves past it. The example does this for every control in its cells, and for the sort buttons in its headers. Its Edit buttons are for the mouse: they have `tabindex="-1"`, since Enter on the cell starts the edit.

## Choices, yes or no, and dates

These three hand over a whole value, so they keep a change at once, with no Enter step.

```ts
Select(h, { ...table.editSelect(cell), view })

Switch(h, { ...table.editToggle(cell), view })

DateField(h, { ...table.editDate(cell), view })
```

| Binding | Kit control | When the value is kept |
| :-- | :-- | :-- |
| `editSelect(cell)` | `Select` | On a pick |
| `editToggle(cell)` | `Switch` | On a change |
| `editDate(cell)` | `DateField` | On a finished date |

## Which cells can be edited

A column read from a Schema can be edited unless its kind is `other`. Turn one off with `editable: false`. Without `onEdit`, every editor is disabled.
