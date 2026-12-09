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

## Many columns too

When a table is also very wide, `virtualGrid` does for the columns what `virtualList` does for the rows. This table has 2,000 customers and 121 columns, one for each month of ten years. Scroll it sideways: only the columns on screen exist.

::Example{name="wide"}

It is a binding for the kit's `VirtualGrid`, and gives it the row count, the row height and each column's width, so a resized column keeps its size.

```ts
VirtualGrid(h, {
  key: "cells",
  props: table.virtualGrid({ rowHeight: 40 }).props,
  view
})
```

`VirtualGrid` draws `<div>`s with table roles, not table elements. `row` and `columnHeader` accept a `<div>` for this: give each header cell `role="columnheader"`. In the view, `cells.rows` and `cells.columns` hold the indexes to draw, into the table's `visible` and `columns`.

Two limits to know. Arrow keys don't move between cells here, because `GridNavigation` needs every cell to exist. And Tab reaches only the columns that are drawn.

## Keep the row model

With this many rows, working out the sorted and filtered list on every draw would be slow. `Table.makeRowModel` remembers it until the rows, the columns or the part of the state that decides them changes.

```ts
const rowModel = Table.makeRowModel<Invoice>()

DataTable({ rows, columns, state, rowModel, paginate: false, onChange, view })
```
