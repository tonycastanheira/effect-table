// 100,000 invoices in one scrolling table. The kit's VirtualList draws only
// the rows on screen, as a real <tbody>, and the table gives it the count.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { VirtualList } from "effect/ui/kit"
import { Input } from "#ui/input"
import { Table as StyledTable, TableCell, TableHead, TableHeader, TableRow, TableSortButton } from "#ui/table"
import { DataTable } from "../../src/effect-ui/index.ts"
import { Column, Table, TableState } from "../../src/index.ts"
import { Invoice, makeInvoices } from "../data.ts"

const rows = makeInvoices(100_000)
const columns = Column.fromStruct(Invoice, {
  columns: {
    id: { header: "Invoice", size: 140 },
    customer: { size: 220 },
    status: { size: 120 },
    amount: { size: 130 },
    issuedAt: { header: "Issued", size: 140 }
  }
})
// Filtering and sorting 100,000 rows on every draw would be felt.
const rowModel = Table.makeRowModel<Invoice>()

// The height effectcn's default cells have. The list is told, not asked: it measures nothing.
const rowHeight = 40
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
  name: "VirtualApp",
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
      rowId: (row: Invoice) => row.id,
      rowModel,
      paginate: false,
      onChange: (state) => Message.ChangedTable({ state }),
      view: (table) =>
        h.div.children(
          h.label.class("mb-3 block max-w-sm text-[13px] font-medium").children(
            "Search",
            Input(h, table.search()).class("mt-1").attr("placeholder", "Customer or status")
          ),
          VirtualList(h, {
            key: "rows",
            props: table.virtualList({ rowHeight }).props,
            view: (list) =>
              list.viewport(
                h.div.class("h-[480px] overflow-auto rounded-md border").attrs({ role: "region", "aria-label": "Invoices, scrollable" })
              ).children(
                list.table(
                  StyledTable(h, { class: "w-auto table-fixed" }).style({ width: `${table.totalSize}px` })
                ).children(
                  h.caption.class("sr-only").children("Invoices. Column headers with buttons sort the table."),
                  TableHeader(h, { sticky: true }).children(
                    TableRow(h).style({ height: `${rowHeight}px` }).children(
                      table.columns.map((column) => {
                        const direction = table.sortOf(column.id)
                        return table.columnHeader({
                          element: TableHead(h, { class: column.kind === "number" ? "text-right" : undefined })
                            .key(column.id).style({ width: `${table.sizeOf(column.id)}px` }),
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
                  list.list(h.tbody).children(
                    list.items.map((index) => {
                      const row = table.visible[index]
                      return row === undefined ? undefined : list.item({ element: table.row({ element: TableRow(h), row }), index })
                        .children(
                          table.columns.map((column) =>
                            TableCell(h, { class: column.kind === "number" ? "truncate text-right tabular-nums" : "truncate" })
                              .key(column.id).children(text(column, row))
                          )
                        )
                    })
                  )
                )
              )
          }),
          // A live region: a screen reader hears the count after each change.
          h.p.attr("role", "status").class("mt-3 text-[13px] text-muted-foreground").children(
            `${count.format(table.visible.length)} of ${count.format(table.total)} invoices`
          )
        )
    })
})
