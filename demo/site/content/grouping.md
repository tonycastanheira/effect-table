---
description: Put rows under a heading for each value of a column, with a total for every group.
---

# Grouping

::Example{name="grouped"}

## Choosing the columns

`groupToggle` is a binding for the kit's `Toggle`. It is pressed while the rows are grouped by the column.

```ts
Toggle(h, {
  element: h.button,
  ...table.groupToggle({ column: "status" })
}).children("Status")
```

Group by a second column and each group splits again below its heading.

## Drawing the groups

`table.grouped` is the list of lines to draw, in order: a heading for each group, then its rows while it is open. `groupButton` goes on a button in a heading's row and opens the group.

## Totals

Give a column an `aggregate` and `table.aggregateOf` works it out for a group or for the whole table.

```ts
const columns = Column.fromStruct(Invoice, {
  columns: { amount: { aggregate: "sum" } }
})
```

`aggregate` is `sum`, `mean`, `min`, `max`, `count`, or your own function of the rows.
