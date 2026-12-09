// The rows stay on a "server". The page holds one page of them, fetched with
// an Effect UI Query whose args are the table's query and whose result is a
// page. The server here is a function with a delay, so the demo needs no
// backend: in an app, the fetcher calls your API.
import { Effect, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Query, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { buttonVariants } from "#ui/button"
import { Input } from "#ui/input"
import { Table as StyledTable, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow, TableSortButton } from "#ui/table"
import { DataTable } from "../../src/effect-ui/index.ts"
import { Column, TableQuery, TableState } from "../../src/index.ts"
import { Invoice, makeInvoices } from "../data.ts"

// The last three columns sit under one heading, "Billing", in a row above the headers.
const columns = Column.fromStruct(Invoice, {
  columns: {
    id: { header: "Invoice" },
    status: { group: "Billing" },
    amount: { group: "Billing" },
    issuedAt: { header: "Issued", group: "Billing" }
  }
})

// What only the server has.
const stored = makeInvoices(100_000)

export class GetInvoices extends Query.Service<GetInvoices>()("demo/GetInvoices", {
  args: TableQuery.TableQuery.fields,
  success: TableQuery.Page(Invoice),
  error: Schema.Never,
  staleTime: "1 minute"
}) {
  static readonly layer = this.toLayer((query) =>
    Effect.sleep("400 millis").pipe(
      Effect.as(TableQuery.run({ rows: stored, columns, query }))
    )
  )
}

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" })
const count = new Intl.NumberFormat("en-US")
const text = (column: Column.Column<Invoice>, row: Invoice): string => {
  const value = column.value(row)
  return typeof value === "number" ? money.format(value) : value instanceof Date ? day.format(value) : String(value)
}
const ariaSort = { asc: "ascending", desc: "descending" } as const

const Message = UiSchema.TaggedEnum({ ChangedTable: { state: TableState.TableState } })

export const Example = Html.component({
  name: "ServerApp",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message,
  queries: {
    // The args are the part of the state that decides the rows, so selecting
    // a row fetches nothing. Typing waits a moment before it fetches.
    invoices: {
      query: GetInvoices,
      args: ({ model }) => TableQuery.fromState(model.table),
      debounce: "250 millis"
    }
  }
}).make({
  init: () => ({ table: TableState.initial }),
  update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
  view: (h, model) => {
    const result = h.queries.invoices
    // While new args load, the query keeps the last page and says it is waiting.
    const page = AsyncResult.isSuccess(result) ? result.value : undefined
    return DataTable({
      rows: page?.rows ?? [],
      columns,
      state: model.table,
      rowModel: TableQuery.rowModel<Invoice>(page),
      onChange: (state) => Message.ChangedTable({ state }),
      view: (table) =>
        h.div.children(
          h.label.class("mb-3 block max-w-sm text-[13px] font-medium").children(
            "Search",
            Input(h, table.search()).class("mt-1").attr("placeholder", "Customer or status")
          ),
          TableContainer(h, { class: "rounded-md border" }).attr("aria-busy", result.waiting ? "true" : undefined).children(
            StyledTable(h, { class: result.waiting ? "opacity-60 transition-opacity" : "transition-opacity" }).children(
              h.caption.class("sr-only").children("Invoices. Column headers with buttons sort the table."),
              TableHeader(h).children(
                // The row of headings: a heading over its columns, a gap over the others.
                TableRow(h).children(
                  table.headerGroups.map((group) =>
                    group.header === undefined
                      ? h.td.key(group.id).attr("colspan", String(group.span))
                      : table.headerGroup({
                        element: TableHead(h, { class: "border-l text-center text-foreground" }).key(group.id),
                        group
                      }).children(group.header)
                  )
                ),
                TableRow(h).children(
                  table.columns.map((column) => {
                    const direction = table.sortOf(column.id)
                    return table.columnHeader({
                      element: TableHead(h, { class: column.kind === "number" ? "text-right" : undefined }).key(column.id),
                      column: column.id
                    }).children(
                      table.sortButton({
                        element: TableSortButton(h, { direction: direction === undefined ? "none" : ariaSort[direction] }),
                        column: column.id
                      }).children(column.header)
                    )
                  })
                )
              ),
              TableBody(h).children(
                table.visible.map((row) =>
                  table.row({ element: TableRow(h).key(row.id), row }).children(
                    table.columns.map((column) =>
                      TableCell(h, { class: column.kind === "number" ? "text-right tabular-nums" : undefined })
                        .key(column.id).children(text(column, row))
                    )
                  )
                ),
                table.visible.length === 0 &&
                  TableRow(h).children(
                    TableCell(h, { class: "h-24 text-center text-muted-foreground" })
                      .attr("colspan", String(table.columns.length))
                      .children(page === undefined ? "Loading invoices…" : "No invoices match.")
                  )
              )
            )
          ),
          h.div.class("mt-3 flex items-center gap-2").children(
            // A live region: a screen reader hears "Loading" and then the new range.
            h.p.attr("role", "status").class("text-[13px] text-muted-foreground").children(
              result.waiting
                ? "Loading…"
                : `${count.format(table.page.from)} to ${count.format(table.page.to)} of ${count.format(table.page.rowCount)} invoices`
            ),
            table.previousPage({ element: h.button.class(buttonVariants({ variant: "outline", size: "sm", class: "ml-auto" })) })
              .children("Previous"),
            table.nextPage({ element: h.button.class(buttonVariants({ variant: "outline", size: "sm" })) }).children("Next")
          )
        )
    })
  }
})
