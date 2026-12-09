---
description: Select rows one at a time, a page at a time, or a range with Shift.
---

# Selection

Selection needs to tell rows apart, so pass `rowId` to `DataTable`. The selection parts throw without it.

::Example{name="native"}

## With native checkboxes

`selectAll` goes on a checkbox in the header and `selectRow` on one in each row.

```ts
table.selectAll({ element: h.input.attr("aria-label", "Select all invoices on this page") })

table.selectRow({ element: h.input.attr("aria-label", "Select " + row.id), row })
```

The header's checkbox selects the rows on the page. It shows the mixed state while only some of them are selected. Shift-click a row's checkbox to select every row from the one used last.

## With the kit's checkboxes

For a table drawn with the kit's `Checkbox`, as a styled one from effectcn is, `checkboxGroup()` gives the props for the kit's `CheckboxGroup` instead. Use one form or the other, not both.

## Reading the selection

The ids of the selected rows are in `state.selection`. `table.selection` says how much of the page is selected, for a line such as "3 selected".

## Rows that open

The example's arrow uses `expander(row)`, a binding for the kit's `Collapsible`, to show more about a row below it.
