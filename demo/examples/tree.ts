// Customers that open to show their invoices. A customer and an invoice are
// the same kind of row here, a line with a name and an amount, and the table
// is told which lines a line holds.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { buttonVariants } from "#ui/button"
import { Table as StyledTable, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow, TableSortButton } from "#ui/table"
import { DataTable, GridNavigation } from "../../src/effect-ui/index.ts"
import { Column, TableState } from "../../src/index.ts"
import { invoices } from "../data.ts"

const Line = Schema.Struct({ id: Schema.String, name: Schema.String, invoices: Schema.Number, amount: Schema.Number })
type Line = typeof Line.Type

const columns = Column.fromStruct(Line, { only: ["name", "invoices", "amount"] })

// Each customer's invoices as lines, by the customer's id.
const below = invoices.reduce((map, invoice) => {
  const line: Line = { id: invoice.id, name: invoice.id, invoices: 1, amount: invoice.amount }
  return map.set(invoice.customer, [...(map.get(invoice.customer) ?? []), line])
}, new Map<string, ReadonlyArray<Line>>())

const customers: ReadonlyArray<Line> = [...below].map(([customer, lines]) => ({
  id: customer,
  name: customer,
  invoices: lines.length,
  amount: lines.reduce((sum, line) => sum + line.amount, 0)
}))

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const ariaSort = { asc: "ascending", desc: "descending" } as const

// The arrow turns down while its row is open, and keeps its room on a row that can't open.
const expandClass = "inline-flex size-6 items-center justify-center rounded-sm text-base text-muted-foreground " +
  "transition-transform hover:bg-accent hover:text-foreground data-[panel-open]:rotate-90 data-[disabled]:invisible"

const Message = UiSchema.TaggedEnum({ ChangedTable: { state: TableState.TableState } })

export const Example = Html.component({
  name: "TreeApp",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message
}).make({
  init: () => ({ table: { ...TableState.initial, pagination: { pageIndex: 0, pageSize: 6 } } }),
  update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
  view: (h, model) =>
    DataTable({
      rows: customers,
      columns,
      state: model.table,
      rowId: (row: Line) => row.id,
      subRows: (row: Line) => below.get(row.id),
      onChange: (state) => Message.ChangedTable({ state }),
      view: (table) =>
        h.div.children(
          TableContainer(h, { class: "rounded-md border" }).children(
            // Arrow keys move between cells: the table is one stop in the Tab order.
            // The focus ring is an outline, which still shows in forced-colours mode.
            GridNavigation(h, {
              key: "cells",
              // A treegrid: each row says its level and its place among its siblings.
              props: { rows: table.tree.length + 1, columns: table.columns.length, tree: true },
              // Enter or F2 on a row's first cell shows and hides its invoices.
              onEmit: {
                Activated: ({ column, row }) => {
                  const entry = table.tree[row - 1]
                  return column !== 0 || entry === undefined ? undefined : table.toggleSubRows(entry.row)
                }
              },
              view: (cells) =>
            cells.grid(StyledTable(h, { class: "[&_td]:outline-none [&_th]:outline-none [&_td:focus-visible]:outline-2 [&_td:focus-visible]:-outline-offset-2 [&_td:focus-visible]:outline-ring [&_th:focus-visible]:outline-2 [&_th:focus-visible]:-outline-offset-2 [&_th:focus-visible]:outline-ring" })).children(
              h.caption.class("sr-only").children("Customers. A button in a customer's row shows and hides its invoices."),
              TableHeader(h).children(
                TableRow(h).children(
                  table.columns.map((column, index) => {
                    const direction = table.sortOf(column.id)
                    return cells.cell({
                      element: table.columnHeader({
                        element: TableHead(h, { class: column.kind === "number" ? "text-right" : undefined }).key(column.id),
                        column: column.id
                      }),
                      row: 0,
                      column: index
                    }).children(
                      // Enter on the header cell moves to its button.
                      cells.control({
                        element: table.sortButton({
                          element: TableSortButton(h, { direction: direction === undefined ? "none" : ariaSort[direction] }),
                          column: column.id
                        }),
                        row: 0,
                        column: index
                      }).children(column.header)
                    )
                  })
                )
              ),
              TableBody(h).children(
                table.tree.map((entry, index) =>
                  table.treeRow({
                    element: TableRow(h, { class: entry.depth > 0 ? "bg-muted/30 text-muted-foreground" : undefined }),
                    entry
                  }).children(
                    cells.cell({ element: TableCell(h), row: index + 1, column: 0 }).children(
                      // Set in by its depth, with the button before the name.
                      h.span.class("flex items-center gap-1").style({ paddingLeft: `${entry.depth * 24}px` }).children(
                        table.expandButton({
                          // For the mouse. With the keyboard, Enter on the cell opens the row.
                          element: h.button.class(expandClass).attr("aria-label", "Invoices of " + entry.row.name).attr("tabindex", "-1"),
                          row: entry.row
                        }).children(h.span.attr("aria-hidden", "true").children("›")),
                        entry.row.name
                      )
                    ),
                    cells.cell({ element: TableCell(h, { class: "text-right tabular-nums" }), row: index + 1, column: 1 })
                      .children(String(entry.row.invoices)),
                    cells.cell({ element: TableCell(h, { class: "text-right tabular-nums" }), row: index + 1, column: 2 })
                      .children(money.format(entry.row.amount))
                  )
                )
              )
            )
            })
          ),
          h.div.class("mt-3 flex items-center gap-2").children(
            h.p.attr("role", "status").class("text-[13px] text-muted-foreground").children(
              `Customers ${table.page.from} to ${table.page.to} of ${table.page.rowCount}`
            ),
            table.previousPage({ element: h.button.class(buttonVariants({ variant: "outline", size: "sm", class: "ml-auto" })) })
              .children("Previous"),
            table.nextPage({ element: h.button.class(buttonVariants({ variant: "outline", size: "sm" })) }).children("Next")
          )
        )
    })
})
