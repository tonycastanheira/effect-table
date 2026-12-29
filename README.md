# effect-table

[![npm version](https://img.shields.io/npm/v/effect-table)](https://www.npmjs.com/package/effect-table)
[![CI](https://github.com/tonycastanheira/effect-table/actions/workflows/ci.yml/badge.svg)](https://github.com/tonycastanheira/effect-table/actions/workflows/ci.yml)
[![CodeQL](https://github.com/tonycastanheira/effect-table/actions/workflows/codeql.yml/badge.svg)](https://github.com/tonycastanheira/effect-table/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/tonycastanheira/effect-table/badge)](https://scorecard.dev/viewer/?uri=github.com/tonycastanheira/effect-table)
[![Package size](https://img.shields.io/npm/unpacked-size/effect-table)](https://www.npmjs.com/package/effect-table)
[![Licence: MIT](https://img.shields.io/npm/l/effect-table)](LICENSE)

A headless data table for [Effect](https://effect.website). It holds the
table's state and works out which rows to show. You write the markup.

It aims to be for Effect what TanStack Table is for React, built on what
Effect already has: columns come from a `Schema`, the state is a `Schema`,
and the controls are the ones in Effect UI's kit.

<a href="https://buymeacoffee.com/tonycast"><img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=tonycast&button_colour=FFDD00&font_colour=000000&font_family=Inter&outline_colour=000000&coffee_colour=ffffff" alt="Buy me a coffee" height="28"></a>

**effect-table is free, open source and built in spare evenings.** If it saves
you time, [a coffee](https://buymeacoffee.com/tonycast) keeps it going. ☕

**[Docs and live examples](https://tonycastanheira.github.io/effect-table/)**

> **Status: early.** Effect UI is itself marked
> experimental, so this API will change with it. This is a community project
> and is not affiliated with Effectful Technologies.

## What it does

- **Columns from a Schema.** `Column.fromStruct(Invoice)` reads one column
  per field, with its header, its kind and, for a set of literals, its options.
- **State you can store.** `TableState` is a Schema, so state read from a URL
  or from storage is checked before it is used.
- **Sorting**, on one column or several, with an order that suits each kind
  of value and puts empty values last.
- **Filtering**, by text, number range, date range, a set of options or a
  boolean, and a search across the text columns.
- **Column visibility and ordering**: hide columns, mark some as always shown, and
  move them by dragging or with the keyboard.
- **Column sizing**: each column has a width, and a handle resizes it by dragging or
  with the keyboard.
- **Column pinning**: keep columns at the left or right edge while the rest scroll.
- **Virtualized rows**: one scrolling table of 100,000 rows, drawn with the kit's
  `VirtualList`.
- **Expanding rows**: open a row to show more below it, with the kit's `Collapsible`.
- **Grouping**: rows under a heading for each value of a column, and of a second
  column below it.
- **Aggregation**: a column's sum, mean, min, max, count or your own function, over a
  group or the whole table.
- **Header groups**: a heading that spans the columns that belong together.
- **Sub-rows**: rows that hold rows, drawn as a tree that opens level by level.
- **Keyboard navigation**: `GridNavigation` makes a table one Tab stop and moves
  between its cells with the arrow keys. Enter or F2 on a cell opens its editor.
- **Editable cells**: a text or number cell opens an editor, and the draft is
  checked against the row's Schema before your `onEdit` gets the value.
  Each kind of column has a binding for its kit control: `NumberField`, `Select`,
  `Switch` and `DateField`.
- **No drag needed**: `columnMenu` gives each column "Move left", "Move right",
  "Narrower", "Wider" and "Reset width" for the kit's `Menu`, beside the drag handles.
- **Faceting**: the values a column holds with how many rows have each, and a number
  or date column's range, for filter controls.
- **Server-side rows**: `TableQuery` is the request and `Page` the answer, both
  Schemas, so they fit an `HttpApi` endpoint or an Effect UI `Query` as they are.
- **Pagination** and **row selection**, including select-all for a page and
  Shift-click for a range.
- **Accessible by default.** The parts set `aria-sort`, the mixed state of a
  select-all checkbox and the disabled states. Every control is a native
  element or a kit component, so the keyboard works without extra code.
- **No styles and no markup of its own.**

## Install

```bash
npm install effect-table effect
```

It needs `effect` 4.2. Effect UI is experimental and can change in any minor
release, so effect-table follows one minor of `effect` at a time.

To run the examples, clone the repository:

```bash
bun install
bun run demo   # http://localhost:5199
```

## A first table

```ts
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Input } from "effect/ui/kit"
import { Column, Table, TableState } from "effect-table"
import { DataTable } from "effect-table/effect-ui"

const Invoice = Schema.Struct({
  id: Schema.String,
  customer: Schema.String,
  status: Schema.Literals(["Draft", "Sent", "Paid"]),
  amount: Schema.Number
})
type Invoice = typeof Invoice.Type

declare const invoices: ReadonlyArray<Invoice>

// One column per field. Defined once, outside the view.
const columns = Column.fromStruct(Invoice, {
  columns: { id: { header: "Invoice" } }
})
const rowModel = Table.makeRowModel<Invoice>()

const Message = UiSchema.TaggedEnum({ ChangedTable: { state: TableState.TableState } })

export const Invoices = Html.component({
  name: "Invoices",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message
}).make({
  init: () => ({ table: TableState.initial }),
  update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
  view: (h, model) =>
    DataTable({
      rows: invoices,
      columns,
      state: model.table,
      rowId: (row: Invoice) => row.id,
      rowModel,
      onChange: (state) => Message.ChangedTable({ state }),
      view: (table) =>
        h.div(
          h.label("Search ", Input(h, table.search()).attr("type", "search")),
          h.table(
            h.thead(
              h.tr(
                table.columns.map((column) =>
                  table.columnHeader({ element: h.th.key(column.id), column: column.id }).children(
                    table.sortButton({ element: h.button, column: column.id }).children(column.header)
                  )
                )
              )
            ),
            h.tbody(
              table.visible.map((row) =>
                table.row({ element: h.tr, row }).children(
                  table.columns.map((column) => h.td.key(column.id).children(String(column.value(row))))
                )
              )
            )
          ),
          table.previousPage({ element: h.button }).children("Previous"),
          h.span.attr("role", "status").children(
            `${table.page.from} to ${table.page.to} of ${table.page.rowCount}`
          ),
          table.nextPage({ element: h.button }).children("Next")
        )
    })
})
```

Your component owns the state. The table reads it, and each change comes back
through `onChange` as the whole next state.

## How it is put together

| Import | What it is |
| :-- | :-- |
| `effect-table` | The core: `Column`, `TableState`, `Sorting`, `Filtering`, `Pagination`, `Selection`, `Visibility`, `Ordering`, `Sizing`, `Pinning`, `Faceting`, `Expanding`, `Grouping`, `Aggregation`, `Headers`, `Tree`, `Editing`, `Table`, `TableQuery`. Pure functions that depend only on `effect`, so they also run on a server or in a test. |
| `effect-table/effect-ui` | `DataTable`, the adapter for Effect UI. |

`DataTable` hands your `view` two kinds of things.

**Parts** go on an element you write, and add the attributes and the handler
to it:

| Part | Element |
| :-- | :-- |
| `columnHeader` | `<th>` |
| `headerGroup` | `<th>` above the columns of a group |
| `sortButton` | `<button>` inside a header |
| `resizeHandle` | any element inside a header, made a slider that sets the width |
| `row` | `<tr>` |
| `groupButton` | `<button>` in a group's heading row |
| `expandButton` | `<button>` in a row that holds sub-rows |
| `treeRow` | `<tr>` in a treegrid, with its level and place |
| `editButton` | `<button>` in a cell that can be edited |
| `editInput` | `<input>`, the cell's editor |
| `startEdit` | nothing: the message that opens a cell's editor, for your own trigger |
| `selectAll`, `selectRow` | `<input>`, as native checkboxes |
| `previousPage`, `nextPage` | `<button>` |

**Bindings** give a kit control its value and what a change sends. Spread
them into the control's call:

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
| `pinToggle()` | `Toggle`, for pinning a column to an edge |
| `virtualList()` | `VirtualList`, for a table that scrolls instead of turning pages |
| `virtualGrid()` | `VirtualGrid`, for a table with so many columns that only the ones on screen are drawn |
| `expander(row)` | `Collapsible`, for a row that opens to show more |
| `groupToggle()` | `Toggle`, for grouping by a column |

```ts
Input(h, table.textFilter("customer"))
```

A mistake, such as a part naming a column that doesn't exist or a number
filter on a text column, throws when the view is drawn, with a message that
names the part and the column.

## Columns

A column's kind decides how it sorts and which filters suit it. A column can
also bring its own rules:

```ts
const columns = Column.fromStruct(Invoice, {
  only: ["customer", "amount", "status"],
  columns: {
    amount: { header: "Total" },
    status: { sortable: false },
    customer: { compare: (a, b) => a.customer.length - b.customer.length }
  }
})
```

`Column.make` defines a column for a value worked out from the row.

## Without a UI

The core works on its own, which is how a server would page a query or a test
would check a filter:

```ts
const state = Table.toggleSort({ state: TableState.initial, column: "amount" })
const { visible, page } = Table.rowModel({ rows: invoices, columns, state })
```

## A ready-made table for effectcn

[registry/ui/data-table.ts](registry/ui/data-table.ts) is a styled `DataTable`:
effectcn's Table, Checkbox, Input and Pagination on the headless one, with search,
sorting, pages and row selection in one call.

```ts
DataTable(h, {
  rows: invoices,
  columns: Column.fromStruct(Invoice),
  state: model.table,
  onChange: (state) => Message.ChangedTable({ state }),
  caption: "Invoices"
})
```

`bun run registry:build` writes its registry item to
`demo/public/r/data-table.json`, which the site serves at
`https://tonycastanheira.github.io/effect-table/r/data-table.json`. The shadcn CLI can add the block to an effectcn
project from that address.

## Styled components and themes

Need styled components, themes as Schemas, charts or agent UI blocks for
Effect UI? See
[effect-ui-components](https://github.com/tonycastanheira/effect-ui-components)
([docs](https://tonycastanheira.github.io/effect-ui-components/) ·
[npm](https://www.npmjs.com/package/effect-ui-components)): over 160
accessible components installed as source via the shadcn CLI.

## Roadmap

[ROADMAP.md](ROADMAP.md) lists what is done and what is planned, compared with
TanStack Table: virtualized
columns.

## Development

```bash
bun run validate     # typecheck, then tests
bun run test:watch
bun run demo
bun run site:build   # the website as a static site, into dist-site/
bun run pages        # after adding a docs page: writes its HTML file
```

The website in `demo/` is a homepage and the docs. Each docs page is a Markdown
file in `demo/site/content`, compiled by Effect UI's own Markdown plugin, and the
live tables in `demo/examples` are placed in them. It is styled with
[effectcn](https://www.effectcn.com)'s components, which live in `demo/ui`. The
library itself has no styles and doesn't depend on them.

## Support

effect-table is built in spare evenings, one feature at a time. If it saved you
an afternoon, or you'd just like to see it reach 1.0 sooner, you can
[☕ buy me a coffee](https://buymeacoffee.com/tonycast). Every cup turns into
more code, and is hugely appreciated.

<a href="https://buymeacoffee.com/tonycast"><img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=tonycast&button_colour=FFDD00&font_colour=000000&font_family=Inter&outline_colour=000000&coffee_colour=ffffff" alt="Buy me a coffee" height="44"></a>

## Licence

MIT
