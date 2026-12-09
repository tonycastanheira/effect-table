---
description: A table of invoices that sorts, searches and turns pages, in one component.
---

# A first table

## Describe a row

Start with the Schema of one row. Most apps already have it.

```ts
import { Schema } from "effect"

const Invoice = Schema.Struct({
  id: Schema.String,
  customer: Schema.String,
  status: Schema.Literals(["Draft", "Sent", "Paid"]),
  amount: Schema.Number
})
type Invoice = typeof Invoice.Type
```

## Read the columns from it

`Column.fromStruct` makes one column for each field. Define the columns once, outside the view.

```ts
import { Column, Table } from "effect-table"

const columns = Column.fromStruct(Invoice, {
  columns: { id: { header: "Invoice" } }
})

// Remembers the filtered and sorted rows between draws.
const rowModel = Table.makeRowModel<Invoice>()
```

## Keep the state in your component

The table keeps no state. Your component holds a `TableState` in its model and stores the one each change reports.

```ts
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { TableState } from "effect-table"

const Message = UiSchema.TaggedEnum({
  ChangedTable: { state: TableState.TableState }
})

export const Invoices = Html.component({
  name: "Invoices",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message
}).make({
  init: () => ({ table: TableState.initial }),
  update: {
    ChangedTable: ($, { state }) => $.evolve({ table: state })
  },
  view: (h, model) => table(h, model.table)
})
```

## Write the markup

`DataTable` works out the rows and hands your `view` a set of parts. A part takes an element you wrote and returns it with the attributes and handlers the table needs.

```ts
import { Input } from "effect/ui/kit"
import { DataTable } from "effect-table/effect-ui"

const table = (h: Html.H<typeof Message.Type>, state: TableState.TableState) =>
  DataTable({
    rows: invoices,
    columns,
    state,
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
                table.columns.map((column) =>
                  h.td.key(column.id).children(String(column.value(row)))
                )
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
```

That is a whole table. Pressing a header sorts by it, typing searches the text columns, and the two buttons turn pages and disable themselves at the ends.

## What you get for free

- Each header has `scope="col"` and, while its column is sorted, `aria-sort`.
- Every control is a native element, so Tab, Space and Enter work without a key handler.
- A change to the sort, a filter or the search goes back to the first page.

## Next

[Columns](columns.html) explains what `fromStruct` reads from a Schema and how to change it.
