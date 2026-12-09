---
description: DataTable hands your view two kinds of things. Parts go on elements you write, and bindings go into kit controls.
---

# Parts and bindings

## Parts

A part takes one of your elements and returns it with the attributes and the handler the table needs. No part adds markup.

```ts
table.sortButton({ element: h.button, column: "amount" }).children("Amount")
```

| Part | Element | What it adds |
| :-- | :-- | :-- |
| `columnHeader` | `<th>`, one for each column | `scope="col"`, `aria-sort`, `data-pinned` |
| `headerGroup` | `<th>`, above its columns | `scope="colgroup"` and its `colspan` |
| `sortButton` | `<button>`, inside a header | A click sorts by the column |
| `resizeHandle` | Any element, inside a header | A slider that sets the column's width |
| `row` | `<tr>`, one for each row | A key, `data-selected`, `data-expanded` |
| `groupButton` | `<button>`, in a group's row | Opens the group, with `aria-expanded` |
| `expandButton` | `<button>`, in a row | Shows its sub-rows, with `aria-expanded` |
| `treeRow` | `<tr>`, in a treegrid | `aria-level`, and its place among its siblings |
| `editButton` | `<button>`, in a cell | Opens the cell's editor |
| `editInput` | `<input>`, in a cell | Enter keeps the draft, Escape drops it |
| `startEdit` | None: it is a message | Opens a cell's editor, for your own trigger |
| `selectAll` | `<input>`, in the header | A checkbox for the rows on the page |
| `selectRow` | `<input>`, one in each row | A checkbox for the row |
| `previousPage`, `nextPage` | `<button>` | Turns the page, disabled at the ends |

## Bindings

A binding gives a kit control its value and what a change sends. Spread it into the control's call.

```ts
Input(h, table.textFilter("customer"))
```

| Binding | Kit control |
| :-- | :-- |
| `search()` | `Input` |
| `textFilter(column)` | `Input` |
| `numberFilter({ column, bound })` | `NumberField` |
| `dateFilter({ column, bound })` | `DateField` |
| `optionsFilter(column)` | `CheckboxGroup` |
| `booleanFilter({ column })` | `Switch` |
| `checkboxGroup()` | `CheckboxGroup`, for row selection |
| `columnVisibility()` | `Menu` or `CheckboxGroup`, for showing and hiding columns |
| `columnOrder()` | `SortableList`, for moving columns |
| `columnMenu(column)` | `Menu`, to move and resize a column without dragging |
| `pinToggle()` | `Toggle`, for pinning a column to an edge |
| `groupToggle()` | `Toggle`, for grouping by a column |
| `expander(row)` | `Collapsible`, for a row that opens to show more |
| `virtualList()` | `VirtualList`, for a table that scrolls instead of turning pages |
| `virtualGrid()` | `VirtualGrid`, for a table with so many columns that only the ones on screen are drawn |
| `edit(cell)`, `editNumber(cell)` | `Input` and `NumberField`, for a cell's draft |
| `editSelect(cell)`, `editToggle(cell)`, `editDate(cell)` | `Select`, `Switch` and `DateField` |

## The row model

Beside the parts, `view` gets what to draw:

| Value | What it is |
| :-- | :-- |
| `visible` | The rows on this page. |
| `matching` | Every row that passes the filters and the search. |
| `page` | `pageIndex`, `pageCount`, `from`, `to`, `rowCount`, `hasPrevious` and `hasNext`. |
| `columns` | The columns to draw, in order, without the hidden ones. |
| `allColumns` | Every column. |
| `selection` | How much of the page is selected. |

## Data attributes

Style a state with the attribute the part sets:

- `columnHeader` and `sortButton`: `data-sort`, `"asc"` or `"desc"`, while the column is sorted.
- `row`: `data-selected`, while the row is selected.
- `sortButton`, `previousPage` and `nextPage`: `data-disabled`, while the button is disabled.

## When something is wrong

A mistake throws when the view is drawn, with a message that names the part and the column. Examples are a part naming a column that doesn't exist, a number filter on a text column, and a selection part without `rowId`.

A part that sets a handler also throws when your element already has one for the same event, since one of the two would be lost.
