# Roadmap

effect-table aims to be for Effect what TanStack Table is for React: a headless
data table whose state and row logic are separate from any markup.

This file tracks what exists and what is planned. The comparison is against
the feature guides of TanStack Table 9.3.

## Reuse before building

Effect UI's kit already has most of the controls a table needs. Each item
below names the kit piece it should be built on. The table's own job is the
state, the row logic and the table semantics, not new controls.

## Done

The first version, before the phases below:

- Columns read from a `Schema.Struct`, with a kind per column
- Table state as a Schema: sorting, filters, search, pagination, selection
- Sorting, with multi-sort and a comparison per column kind
- Column filtering, with five filter kinds
- Search across text columns
- Pagination
- Row selection, with a mixed state for the header checkbox
- One row model that filters, sorts and pages
- A headless `DataTable` for Effect UI
- A demo page, which grew into the docs site in Phase 2

## Next

In this order:

1. A pass with VoiceOver and NVDA (see Accessibility)
2. Phase 7: a starter, a place for feedback, and the effectcn offer
3. A worked `HttpApi` endpoint (Phase 4)
4. The two cell-editor gaps: a click outside, and a guide for focus
5. Sub-row search, pages for a grouped table and nested headings, once someone needs them

## Phase 1: finish what exists

- [x] Per-column `sortable` and `filterable`, and custom compare and filter functions
- [x] Filter bindings in `DataTable`, one per column kind, that plug into the kit's own controls: `Input`, `NumberField`, `DateField`, `Select`, `Switch`
- [x] Selection that plugs into the kit's `CheckboxGroup` and `Checkbox`, beside the native checkbox parts
- [x] Build `search` on the kit's `Input`, and follow the kit's `forward` rule so a part's attributes win
- [x] Shift-click range selection
- [x] A cached row model, so unchanged inputs aren't filtered and sorted again

## Phase 2: go public

- [x] README and licence file
- [x] Ready to publish: a build to `dist`, a manifest that ships only that, and a CI workflow
- [x] GitHub repository, with `repository` and `homepage` in `package.json`
- [x] First npm release: `effect-table` 0.1.0
- [x] Releases from a `v*` tag: a workflow publishes to npm with trusted publishing and provenance, and makes the GitHub release from `CHANGELOG.md`. What each version holds is in the changelog
- [x] A demo website in Effect's visual style, marked as a community project: built with effectcn's components, `bun run site:build`
- [x] A homepage and docs laid out like effect.website: docs pages are Markdown, compiled by Effect UI's `Markdown` plugin, with the live examples placed in them
- [x] Put the demo website online: GitHub Pages, deployed on each push to `main`
- [x] The code samples in the docs and the README are compiled by `bun run samples`, as part of `validate`

## Phase 3: column features

- [x] Column visibility, drawn with the kit's `Menu` checkbox items
- [x] Column ordering, dragged and keyed with the kit's `SortableList`
- [x] Column sizing and resizing, with a slider handle of our own (the kit has no resizer)
- [x] Column pinning, left and right, with a binding for the kit's `Toggle`

## Phase 4: large tables

- [x] Virtualized rows, on the kit's `VirtualList` as a real `<tbody>` (`paginate: false` and `virtualList()`)
- [x] Virtualized columns, on the kit's `VirtualGrid`, for tables with very many columns (`virtualGrid()`; `row` and `columnHeader` take a `<div>`)
- [x] Arrow keys in a table drawn with `VirtualGrid`: `GridNavigation`'s parts take a `<div>`, and focus waits a few frames for a cell that isn't drawn yet, while the table scrolls to `active`
- [x] Server-side mode: `TableQuery`, the part of the state a server needs, and `Page`, its answer, both Schemas; fetched through `effect/ui`'s `Query` in the demo
- [ ] A worked `HttpApi` endpoint that takes a `TableQuery` and answers from a database
- [x] Faceting: the values of a column with their counts, and its range, for filter controls
- [x] Facets from a server, as part of a `Page`: `TableQuery.run`'s `facets`, and `DataTable`'s `facets` option

## Phase 5: hierarchy

- [x] Expanding rows, opened with the kit's `Collapsible`: a details row below a row
- [x] Sub-rows: rows that hold rows, shown as a tree (`subRows`, `tree` and `expandButton`)
- [ ] Filtering and search that look inside sub-rows
- [x] Grouping by one or more columns, with headings that open and close
- [ ] Pages for a grouped table
- [x] Aggregation: sum, mean, min, max, count and unique, or a column's own function, for group headings and footers
- [x] Header groups: one row of headings that span the columns of a group
- [ ] Headings nested more than one level deep

## Phase 6: beyond TanStack Table

- [x] Arrow-key movement between cells, with the ARIA grid pattern: `GridNavigation`, on the kit's `ListNavigation` for each axis and `DirectionProvider`
- [x] Enter to move from a cell to the control inside it, with `GridNavigation`'s `control` part, and Page Up and Page Down. Escape goes back to the cell, except from a control that handles keys itself, such as the kit's `Select`: Effect UI gives a key to the innermost handler only
- [x] Editable cells checked by the row's Schema: `Editing`, `editButton`, `editInput` and `edit`, with the kit's `Input` and `Field`
- [x] A number editor on the kit's `NumberField`: `editNumber`
- [x] Editors for choice, yes/no and date columns, on the kit's `Select`, `Switch` and `DateField`: `editSelect`, `editToggle` and `editDate`
- [x] Starting an edit from the focused cell with Enter or F2: `GridNavigation` emits `Activated`, and `startEdit` is the message that opens the editor
- [x] A `DataTable` block in effectcn's style: `registry/ui/data-table.ts`, with its registry item built by `bun run registry:build`

## Phase 7: first users

- [ ] A starter people can open and run, such as a StackBlitz project
- [ ] A place for feedback: GitHub Discussions, and a list of what people ask for
- [ ] Offer the block to the effectcn registry
- [ ] A post in Effect's Discord

## Accessibility

Checked on every demo page on 9 December 2026: names, table semantics,
contrast in light and dark, target sizes, ids, landmarks and headings.
The 121-column example, the server example's filters and the grid as one Tab
stop came later: axe and the browser checked them, but not this full pass.

- [x] Every table has a name, and every header cell a scope
- [x] Controls keep 3:1 contrast and show without hover
- [x] Scrollable regions that take focus have a name
- [x] The grid's focus ring is an outline, so it shows in forced-colours mode
- [x] Moving and resizing a column with one click or tap, without dragging: `columnMenu`, on the kit's `Menu` (WCAG 2.5.7)
- [x] A wider hit area for the resize handle: 24 pixels in the full example, with a thin line drawn at the edge (WCAG 2.5.8)
- [x] `aria-level`, `aria-posinset` and `aria-setsize` on the rows of a tree, with `role="treegrid"`: the `treeRow` part, and `tree: true` on `GridNavigation`
- [ ] A pass with VoiceOver and NVDA: nothing has been heard in a screen reader yet
- [x] A test in the suite that runs an accessibility checker over each demo page: axe-core reads every example's first render. It can't judge colour contrast, target size, or anything that opens later

## Known gaps

- Facets and aggregates are worked out again on every draw
- A search in a virtualized table doesn't scroll it back to the top
- A click outside an open cell editor leaves it open
- Moving focus into and out of a cell editor is the page's job; the README doesn't show how yet
- Selection parts work on the top rows of a tree only, and a grouped table has no selection
- In a table drawn with `VirtualGrid`, Tab reaches only the columns that are drawn
- Escape doesn't take focus from the kit's `Select` back to its cell: Effect UI gives the key to the innermost handler only
- Focus tries 8 frames for a cell that isn't drawn yet; that number is a guess, not measured

## Not planned

A React adapter: effect-table is for Effect UI. The core has no UI in it, so
another adapter stays possible.

Cell selection, cell spanning, row pinning, web-worker row models and
per-feature plugins. They serve spreadsheet-style tables or bundle size, and
can be added when someone needs them.
