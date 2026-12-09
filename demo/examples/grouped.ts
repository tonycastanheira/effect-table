// The invoices under a heading for each status, and for each customer below
// it. The table builds the groups and says which are open; the page draws a
// row for each heading and each invoice.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Toggle } from "effect/ui/kit"
import { buttonVariants } from "#ui/button"
import { Table as StyledTable, TableBody, TableCell, TableContainer, TableFooter, TableHead, TableHeader, TableRow } from "#ui/table"
import { DataTable } from "../../src/effect-ui/index.ts"
import { Column, TableState } from "../../src/index.ts"
import { Invoice, invoices } from "../data.ts"

const columns = Column.fromStruct(Invoice, { columns: { id: { header: "Invoice" }, issuedAt: { header: "Issued" } } })
const headers = Object.fromEntries(columns.map((column) => [column.id, column.header]))

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" })
const text = (column: Column.Column<Invoice>, row: Invoice): string => {
  const value = column.value(row)
  return typeof value === "number" ? money.format(value) : value instanceof Date ? day.format(value) : String(value)
}

// How far a line is set in for each level it is under.
const indent = (depth: number) => ({ paddingLeft: `${12 + depth * 20}px` })

const arrowClass = "inline-block w-4 text-muted-foreground transition-transform group-data-[panel-open]:rotate-90"

const Message = UiSchema.TaggedEnum({ ChangedTable: { state: TableState.TableState } })

export const Example = Html.component({
  name: "GroupedApp",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message
}).make({
  // Grouped by status to start with, sorted so the groups come in a steady order.
  init: () => ({
    table: { ...TableState.initial, grouping: ["status"], sorting: [{ column: "status", direction: "asc" as const }] }
  }),
  update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
  view: (h, model) =>
    DataTable({
      rows: invoices,
      columns,
      state: model.table,
      rowId: (row: Invoice) => row.id,
      onChange: (state) => Message.ChangedTable({ state }),
      view: (table) =>
        h.div.children(
          h.div.class("mb-3 flex items-center gap-2").attrs({ role: "group", "aria-label": "Group by" }).children(
            h.span.class("text-[13px] font-medium").attr("aria-hidden", "true").children("Group by"),
            // The kit's Toggle: pressed while the rows are grouped by the column.
            (["status", "customer"] as const).map((column) =>
              Toggle(h, {
                element: h.button.key(column).class(
                  buttonVariants({ variant: "outline", size: "sm", class: "aria-pressed:bg-brand-soft" })
                ),
                ...table.groupToggle({ column })
              }).children(headers[column])
            )
          ),
          TableContainer(h, { class: "rounded-md border" }).children(
            StyledTable(h).children(
              h.caption.class("sr-only").children("Invoices in groups. A button in a group's row opens and closes it."),
              TableHeader(h).children(
                TableRow(h).children(
                  table.columns.map((column) =>
                    table.columnHeader({
                      element: TableHead(h, { class: column.kind === "number" ? "text-right" : undefined }).key(column.id),
                      column: column.id
                    }).children(column.header)
                  )
                )
              ),
              TableBody(h).children(
                table.grouped.map((entry) =>
                  entry._tag === "Group"
                    ? TableRow(h, { class: "bg-muted/40" }).key(entry.group.id).children(
                      // A header cell for its rows, so a screen reader names the group.
                      h.th.attrs({ scope: "rowgroup", colspan: String(table.columns.length) })
                        .class("p-0 text-left font-medium").children(
                          table.groupButton({
                            element: h.button.class("group flex w-full items-center gap-1 py-2 pr-3 text-left text-[13px]")
                              .style(indent(entry.group.depth)),
                            group: entry.group
                          }).children(
                            h.span.class(arrowClass).attr("aria-hidden", "true").children("›"),
                            `${headers[entry.group.column]}: ${entry.group.value}`,
                            h.span.class("ml-1 font-normal text-muted-foreground tabular-nums")
                              .children(` ${entry.group.rows.length} invoices`),
                            // The group's total: the table sums the Amount column over its rows.
                            h.span.class("ml-auto tabular-nums").children(
                              money.format(Number(table.aggregateOf({ column: "amount", rows: entry.group.rows })))
                            )
                          )
                        )
                    )
                    : table.row({ element: TableRow(h), row: entry.row }).children(
                      table.columns.map((column, index) =>
                        TableCell(h, { class: column.kind === "number" ? "text-right tabular-nums" : undefined })
                          .key(column.id)
                          .style(index === 0 ? indent(entry.depth) : {})
                          .children(text(column, entry.row))
                      )
                    )
                ),
                table.grouped.length === 0 &&
                  TableRow(h).children(
                    TableCell(h, { class: "h-24 text-center text-muted-foreground" })
                      .attr("colspan", String(table.columns.length))
                      .children("Pick a column to group by.")
                  )
              ),
              // With no rows given, the aggregate is over every invoice.
              TableFooter(h).children(
                TableRow(h).children(
                  table.columns.map((column, index) =>
                    index === 0
                      ? h.th.key(column.id).attr("scope", "row").class("px-3 py-2 text-left").children("Total")
                      : TableCell(h, { class: column.kind === "number" ? "text-right tabular-nums" : undefined })
                        .key(column.id)
                        .children(column.id === "amount" ? money.format(Number(table.aggregateOf({ column: "amount" }))) : "")
                  )
                )
              )
            )
          )
        )
    })
})
