---
description: A drawn DataTable for an effectcn project. One call gives a search field, the table, checkboxes and a pager.
---

# The effectcn block

Everything inside the frame below comes from one call.

::Example{name="block"}

## What it is

The block is a styled `DataTable`: effectcn's Table, Checkbox, Input and Pagination on the headless one. It is a single file, meant to be copied into your project and changed.

```ts
DataTable(h, {
  rows: invoices,
  columns: Column.fromStruct(Invoice),
  state: model.table,
  onChange: (state) => Message.ChangedTable({ state }),
  caption: "Invoices"
})
```

## Options

| Option | What it does |
| :-- | :-- |
| `caption` | The table's name, read by a screen reader. Required. |
| `rowId` | How to tell rows apart. Needed for `selectable`. |
| `selectable` | Adds a checkbox to each row and one to the header. |
| `search` | Shows or hides the search field. |
| `cell` | Draws a cell yourself. Return `undefined` to keep the value as text. |
| `labels` | Every word the block shows or reads out, to translate or reword. |

## Adding it to a project

The block's registry item is built to `r/data-table.json` on this site. Once the site is online and effect-table is on npm, the shadcn CLI can add the block to an effectcn project from that address.
