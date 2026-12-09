// The same invoices with the table's native checkbox parts, `selectAll` and
// `selectRow`, in place of the kit's. Shift-click a checkbox to select a range.
// Each row also opens to show more, with the kit's Collapsible.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Collapsible } from "effect/ui/kit"
import { buttonVariants } from "#ui/button"
import { Table as StyledTable, TableCell, TableContainer, TableHead, TableHeader, TableRow } from "#ui/table"
import { DataTable } from "../../src/effect-ui/index.ts"
import { Column, TableState } from "../../src/index.ts"
import { Invoice, invoices } from "../data.ts"

const columns = Column.fromStruct(Invoice, { only: ["id", "customer", "status"] })

const box = "size-4 align-middle accent-[var(--brand)]"

// The arrow turns down while its row is open.
const expandClass = "inline-flex size-6 items-center justify-center rounded-sm text-base text-muted-foreground " +
  "transition-transform hover:bg-accent hover:text-foreground data-[panel-open]:rotate-90"

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" })

const Message = UiSchema.TaggedEnum({ ChangedTable: { state: TableState.TableState } })

export const Example = Html.component({
  name: "NativeApp",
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
      onChange: (state) => Message.ChangedTable({ state }),
      view: (table) =>
        h.div.children(
          TableContainer(h, { class: "rounded-md border" }).children(
            StyledTable(h).children(
              h.caption.class("sr-only").children("Invoices. A button in each row shows and hides its details."),
              TableHeader(h).children(
                TableRow(h).children(
                  TableHead(h, { class: "w-px" }).children(
                    table.selectAll({ element: h.input.class(box).attr("aria-label", "Select all invoices on this page") })
                  ),
                  TableHead(h, { class: "w-px pr-0" }).attr("scope", "col").children(h.span.class("sr-only").children("Details")),
                  table.columns.map((column) =>
                    table.columnHeader({ element: TableHead(h).key(column.id), column: column.id }).children(column.header)
                  )
                )
              ),
              // Each row is the kit's Collapsible, in a <tbody> of its own so the row
              // and the row it opens stay together: the trigger is a button in the
              // row, and the panel is the row below. The table says which are open.
              table.visible.map((row) =>
                Collapsible(h, {
                  key: row.id,
                  ...table.expander(row),
                  view: (collapsible) =>
                    collapsible.root(h.tbody.class("border-b last:border-b-0")).children(
                      table.row({ element: TableRow(h, { class: "border-b-0" }), row }).children(
                        TableCell(h, { class: "w-px" }).children(
                          table.selectRow({ element: h.input.class(box).attr("aria-label", "Select " + row.id), row })
                        ),
                        TableCell(h, { class: "w-px pr-0" }).children(
                          collapsible.trigger(h.button.class(expandClass))
                            .attr("aria-label", "Details of " + row.id)
                            .children(h.span.attr("aria-hidden", "true").children("›"))
                        ),
                        table.columns.map((column) => TableCell(h).key(column.id).children(String(column.value(row))))
                      ),
                      collapsible.panel(TableRow(h, { class: "border-b-0 bg-muted/40 hover:bg-muted/40" }))?.children(
                        TableCell(h, { class: "py-3 text-[13px] text-muted-foreground" })
                          .attr("colspan", String(table.columns.length + 2))
                          .children(`${money.format(row.amount)}, issued ${day.format(row.issuedAt)}`)
                      )
                    )
                })
              )
            )
          ),
          h.div.class("mt-3 flex items-center gap-2").children(
            h.p.attr("role", "status").class("text-[13px] text-muted-foreground").children(
              `${table.state.selection.length} selected`
            ),
            table.previousPage({ element: h.button.class(buttonVariants({ variant: "outline", size: "sm", class: "ml-auto" })) })
              .children("Previous"),
            table.nextPage({ element: h.button.class(buttonVariants({ variant: "outline", size: "sm" })) }).children("Next")
          )
        )
    })
})
