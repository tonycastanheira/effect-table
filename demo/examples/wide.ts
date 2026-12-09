// 2,000 customers by ten years of months: 121 columns. The kit's VirtualGrid
// draws only the rows and the columns on screen, and the table gives it both
// counts and each column's width.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { VirtualGrid } from "effect/ui/kit"
import { TableSortButton } from "#ui/table"
import { DataTable, GridNavigation } from "../../src/effect-ui/index.ts"
import { Column, Table, TableState } from "../../src/index.ts"
import { customerNames } from "../data.ts"

interface Customer {
  readonly id: string
  readonly name: string
  /** What the customer paid in each month, oldest first. */
  readonly months: ReadonlyArray<number>
}

const monthCount = 120
const monthName = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" })

// The same figures on every load, so the demo can be described in words.
const rows: ReadonlyArray<Customer> = Array.from({ length: 2_000 }, (_, index) => ({
  id: `C-${String(index + 1).padStart(4, "0")}`,
  name: `${customerNames[index % customerNames.length]} ${Math.floor(index / customerNames.length) + 1}`,
  months: Array.from({ length: monthCount }, (_, month) => ((index * 7919 + month * 104729) % 900000) / 100)
}))

const columns: ReadonlyArray<Column.Column<Customer>> = [
  Column.make<Customer>({ id: "name", header: "Customer", kind: "string", size: 220, value: (row) => row.name }),
  ...Array.from({ length: monthCount }, (_, month) =>
    Column.make<Customer>({
      id: `month-${month}`,
      header: monthName.format(new Date(2016, month, 1)),
      kind: "number",
      size: 130,
      value: (row) => row.months[month]
    }))
]
// Sorting 2,000 rows on every scroll would be felt.
const rowModel = Table.makeRowModel<Customer>()

// The grid is told every size: it measures nothing.
const rowHeight = 40
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const count = new Intl.NumberFormat("en-US")
const ariaSort = { asc: "ascending", desc: "descending" } as const

const toIndex = (index: number) => ({ _tag: "Index" as const, index })

const cellClass = "flex items-center truncate border-b px-3"

const Message = UiSchema.TaggedEnum({ ChangedTable: { state: TableState.TableState } })

export const Example = Html.component({
  name: "WideApp",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message
}).make({
  init: () => ({ table: TableState.initial }),
  update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
  view: (h, model) =>
    DataTable({
      rows,
      columns,
      state: model.table,
      rowId: (row: Customer) => row.id,
      rowModel,
      paginate: false,
      onChange: (state) => Message.ChangedTable({ state }),
      view: (table) => {
        const grid = table.virtualGrid({ rowHeight }).props
        return h.div.children(
          // Arrow keys move between the cells. The header row is row 0.
          GridNavigation(h, {
            key: "keys",
            props: { rows: table.visible.length + 1, columns: table.columns.length },
            view: (keys) =>
          VirtualGrid(h, {
            key: "cells",
            props: {
              // `initialCount` is what is drawn before the size of the scroll area is
              // known, and on a server. `scrollTo` brings in the cell the keys moved
              // to, which may not be drawn yet: Page Down, End, Ctrl+Home.
              rows: {
                ...grid.rows,
                initialCount: 14,
                ...(keys.active.row === 0 ? {} : { scrollTo: { target: toIndex(keys.active.row - 1), align: "nearest" as const } })
              },
              columns: {
                ...grid.columns,
                initialCount: 8,
                scrollTo: { target: toIndex(keys.active.column), align: "nearest" as const }
              }
            },
            view: (cells) =>
              cells.viewport(
                h.div.class("h-[480px] overflow-auto rounded-md border text-sm")
                  .attrs({ role: "region", "aria-label": "Payments by month, scrollable" })
              ).children(
                cells.grid(keys.grid(h.div).attr("aria-label", "Payments by month. Column headers with buttons sort the table.")).children(
                  // The header row stays at the top while the rows scroll under it.
                  h.div.attr("role", "rowgroup").class("sticky top-0 z-10 bg-card").children(
                    h.div.attrs({ role: "row", "aria-rowindex": "1" }).class("flex").style({ height: `${rowHeight}px` }).children(
                      cells.columns.map((index) => {
                        const column = table.columns[index]
                        if (column === undefined) return undefined
                        const direction = table.sortOf(column.id)
                        return keys.cell({ row: 0, column: index, element: cells.cell({
                          element: table.columnHeader({
                            element: h.div.attr("role", "columnheader").key(column.id)
                              .class(cellClass + " text-xs" + (column.kind === "number" ? " justify-end" : "")),
                            column: column.id
                          }),
                          index
                        }) }).children(
                          // Enter on the header cell moves to its button.
                          keys.control({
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
                  cells.body(h.div).children(
                    cells.rows.map((rowIndex) => {
                      const row = table.visible[rowIndex]
                      return row === undefined ? undefined : cells.row({ element: table.row({ element: h.div, row }), index: rowIndex })
                        .children(
                          cells.columns.map((index) => {
                            const column = table.columns[index]
                            if (column === undefined) return undefined
                            const value = column.value(row)
                            return keys.cell({ row: rowIndex + 1, column: index, element: cells.cell({
                              element: h.div.key(column.id).attr("role", "gridcell")
                                .class(cellClass + " outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" + (column.kind === "number" ? " justify-end tabular-nums" : "")),
                              index
                            }) }).children(typeof value === "number" ? money.format(value) : String(value))
                          })
                        )
                    })
                  )
                )
              )
          }) }),
          // A live region: a screen reader hears the count after each change.
          h.p.attr("role", "status").class("mt-3 text-[13px] text-muted-foreground").children(
            `${count.format(table.visible.length)} customers, ${count.format(table.columns.length)} columns`
          )
        )
      }
    })
})
