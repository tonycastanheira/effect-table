// The DataTable block: one call draws the search field, the table, the
// checkboxes and the pager. The page keeps the table's state and nothing else.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { DataTable } from "../../registry/ui/data-table.ts"
import { Column, TableState } from "../../src/index.ts"
import { Invoice, invoices } from "../data.ts"

const columns = Column.fromStruct(Invoice)
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })

const Message = UiSchema.TaggedEnum({ ChangedTable: { state: TableState.TableState } })

export const Example = Html.component({
  name: "BlockApp",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message
}).make({
  init: () => ({ table: TableState.initial }),
  update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
  view: (h, model) =>
    h.div.children(
      DataTable(h, {
        rows: invoices,
        columns,
        state: model.table,
        onChange: (state) => Message.ChangedTable({ state }),
        rowId: (row) => row.id,
        selectable: true,
        caption: "Invoices",
        labels: { searchPlaceholder: "Customer or status", selectRow: (row) => "Select " + row.id },
        // Only the amount needs drawing: every other cell shows its value as text.
        cell: ({ column, row }) => (column.id === "amount" ? money.format(row.amount) : undefined)
      })
    )
})
