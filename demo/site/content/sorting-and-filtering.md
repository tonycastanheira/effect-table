---
description: Sort by one column or several, filter each column by its kind, and search the text columns.
---

# Sorting and filtering

This table has every column control at once: sorting, a filter for each kind of column, search, and columns you can hide, move, resize and pin.

::Example{name="full"}

## Sorting

Put `sortButton` on a button inside each header, and `columnHeader` on the header itself.

```ts
table.columnHeader({ element: h.th.key(column.id), column: column.id }).children(
  table.sortButton({ element: h.button, column: column.id }).children(column.header)
)
```

A press sorts by the column, a second press reverses it, and a third clears it. With Shift held, the column is added to the sort instead of replacing it.

Each kind of value has an order that suits it, and empty values go last in either direction. `table.sortOf(column.id)` gives the column's direction, to draw an arrow.

## Filters

Each kind of column has a filter, and each filter is a binding for a kit control.

```ts
Input(h, table.textFilter("customer"))

Switch(h, { ...table.booleanFilter({ column: "urgent" }), view })
```

| Kind of column | Binding | Kit control |
| :-- | :-- | :-- |
| Text | `textFilter(column)` | `Input` |
| Number | `numberFilter({ column, bound })`, with `"min"` or `"max"` | `NumberField` |
| Date | `dateFilter({ column, bound })`, with `"from"` or `"to"` | `DateField` |
| A set of options | `optionsFilter(column)` | `CheckboxGroup` |
| Yes or no | `booleanFilter({ column })` | `Switch` |

## Search

`search()` is one field that looks in every text column.

```ts
Input(h, table.search()).attr("type", "search")
```

## Facets

`table.facet(column)` says what a column holds among the rows the other filters leave: each value with how many rows have it, and a number or date column's range. The example uses it for the counts beside each status and for the hints in the amount fields.

## Column layout

The same table hides, moves, resizes and pins its columns. Each is a binding:

- `columnVisibility()` for a `Menu` of the columns.
- `columnOrder()` for a `SortableList` over the headers.
- `resizeHandle` for the strip on a header's edge, which is a slider for the keyboard. Style it at least 24 pixels wide, so it is easy to press; the example draws only a thin line inside that width.
- `pinToggle()` for a `Toggle` that keeps a column at an edge.
- `columnMenu(column)` for a `Menu` with "Move left", "Wider" and the rest, so nothing needs a drag.
