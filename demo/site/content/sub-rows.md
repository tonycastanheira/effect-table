---
description: Rows that hold rows, drawn as a tree that opens level by level, and moved through with the arrow keys.
---

# Sub-rows

::Example{name="tree"}

## Saying which rows hold rows

Pass `subRows` to `DataTable`. It returns a row's children, or nothing.

```ts
DataTable({
  rows: customers,
  columns,
  state,
  rowId: (row) => row.id,
  subRows: (row) => invoicesOf.get(row.id),
  onChange,
  view
})
```

## Drawing the tree

`table.tree` is the flat list of lines to draw. Each entry has the `row`, its `depth`, whether it `hasSubRows` and whether it is `open`. Set a row in by its depth, and put `expandButton` on a button in each row that holds rows.

```ts
table.tree.map((entry) =>
  table.row({ element: h.tr, row: entry.row }).children(
    h.td.style({ paddingLeft: `${entry.depth * 24}px` }).children(
      entry.hasSubRows
        ? table.expandButton({ element: h.button, row: entry.row }).children("Open")
        : undefined
    )
  )
)
```

Sorting orders the sub-rows too, each among its siblings.

## Telling a screen reader it is a tree

Indenting shows the levels to the eye only. For a screen reader, make the table a treegrid:

- Pass `tree: true` to `GridNavigation`, which sets `role="treegrid"` on the table.
- Draw each row with `treeRow` in place of `row`.

```ts
table.tree.map((entry) =>
  table.treeRow({ element: h.tr, entry }).children(/* the cells */)
)
```

`treeRow` adds the row's level, its place among its siblings ("3 of 12"), and whether it is open. A top row's place counts the rows on earlier pages too.

## Moving between cells

The example wraps its table in `GridNavigation`, from `effect-table/effect-ui`. The table becomes one stop in the Tab order, and the arrow keys move between its cells.

| Key | What it does |
| :-- | :-- |
| Arrow keys | Move one cell. They stop at the edges. |
| Home, End | The first and the last cell of the row. |
| Ctrl+Home, Ctrl+End | The first and the last cell of the table. |
| Page Up, Page Down | Ten rows up or down, or as many as `pageSize` says. |
| Enter, F2 | Reported to you as `Activated`. The example opens and closes a row with it, through `toggleSubRows`. If the cell was given a `control`, focus moves to it. |
| Escape, on a control in a cell | Back to the cell. |

A key pressed inside a text field is left alone.
