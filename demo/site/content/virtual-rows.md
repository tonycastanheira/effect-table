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

### Arrow keys

`GridNavigation` works here too. Its `grid` and `cell` parts take a `<div>`; give each body cell `role="gridcell"`. Click a cell in the example, then try the arrow keys, Page Down, End and Ctrl+Home.

A key can move to a cell that isn't drawn yet. `GridNavigation`'s `active` is that cell right away, so pass it to `VirtualGrid` as the place to scroll to. Focus arrives once the cell is drawn.

```ts
const index = (index: number) => ({ _tag: "Index" as const, index })
const grid = table.virtualGrid({ rowHeight: 40 }).props

GridNavigation(h, {
  props: { rows: table.visible.length + 1, columns: table.columns.length },
  view: (keys) =>
    VirtualGrid(h, {
      key: "cells",
      props: {
        // Row 0 is the header row, which is always drawn.
        rows: keys.active.row === 0
          ? grid.rows
          : { ...grid.rows, scrollTo: { target: index(keys.active.row - 1), align: "nearest" } },
        columns: { ...grid.columns, scrollTo: { target: index(keys.active.column), align: "nearest" } }
      },
      view
    })
})
```

One limit to know: Tab reaches only the columns that are drawn.

## Keep the row model

With this many rows, working out the sorted and filtered list on every draw would be slow. `Table.makeRowModel` remembers it until the rows, the columns or the part of the state that decides them changes.

```ts
const rowModel = Table.makeRowModel<Invoice>()

DataTable({ rows, columns, state, rowModel, paginate: false, onChange, view })
```
