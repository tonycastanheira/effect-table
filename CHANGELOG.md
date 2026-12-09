# Changelog

What changed in each release. The release workflow copies a version's section
into its GitHub release, so write the section before tagging.

## Unreleased

- **Facets from a server.** A `TableQuery.Page` can carry `facets`: per column, the counts of its values and its range. `TableQuery.run` counts the columns named in its new `facets` option, and `DataTable`'s new `facets` option makes `facet()` return the server's numbers.
- **A grid is one Tab stop.** `GridNavigation`'s `control` part now gives the control `tabindex="-1"`, so Tab moves past the grid and Enter or F2 on the cell reaches the control. A control you pass through it can no longer be reached with Tab.

## 0.2.1

- **Arrow keys in a `VirtualGrid` table.** `GridNavigation`'s `grid` and `cell` parts take a `<div>`, and a key can move to a cell that isn't drawn yet: scroll the table to `active`, and focus arrives once the cell exists.

## 0.2.0

- **Page Up and Page Down** in `GridNavigation` move ten rows, or as many as the new `pageSize` prop says.
- **Enter into a control.** Pass a cell's switch, date input or link through `GridNavigation`'s new `control` part. Enter or F2 on the cell moves focus to it, and Escape comes back. `Activated` is still emitted.
- **Virtualized columns.** `virtualGrid()` is a binding for the kit's `VirtualGrid`, for a table with so many columns that only the ones on screen should exist. `row` and `columnHeader` accept a `<div>` for it.

Arrow keys don't work yet in a table drawn with `VirtualGrid`.

## 0.1.0

The first release: columns from a Schema, table state as a Schema, sorting,
filtering, search, facets, pages, grouping, sub-rows, column visibility, order,
pinning and resizing, selection, editable cells, virtual rows, server-side
rows, keyboard navigation with `GridNavigation`, and a styled block.
