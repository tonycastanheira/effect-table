---
description: One scrolling table with no pages. Only the rows on screen are drawn.
---

# Virtual rows

This table holds 100,000 invoices. Search and sort work on all of them.

::Example{name="virtual"}

## Turn the pages off

Pass `paginate: false`, so `visible` holds every matching row.

## Draw with the kit's VirtualList

`virtualList` is a binding for the kit's `VirtualList`, which draws only the rows on screen and keeps the scrollbar the right length.

```ts
VirtualList(h, {
  key: "rows",
  props: table.virtualList({ rowHeight: 40 }).props,
  view: (list) => list.viewport(h.div).children(/* the rows on screen */)
})
```

Every row has the same height, which is what makes the arithmetic cheap.

## Keep the row model

With this many rows, working out the sorted and filtered list on every draw would be slow. `Table.makeRowModel` remembers it until the rows, the columns or the part of the state that decides them changes.

```ts
const rowModel = Table.makeRowModel<Invoice>()

DataTable({ rows, columns, state, rowModel, paginate: false, onChange, view })
```
