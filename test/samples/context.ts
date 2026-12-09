// What the code samples in the docs assume is already there.
//
// A sample in a guide is a few lines, not a whole file: it uses `table`, `h`,
// `Invoice` and the like without saying where they come from. `bun run samples`
// puts each sample in a file that imports those names from here, then compiles
// it, so a sample that stops matching the library fails the build.
//
// Add a name here when a new sample needs one. A sample that declares or
// imports a name itself uses its own.
import { Schema } from "effect"
import { Query, UiSchema } from "effect/ui"
import type { Html as HtmlTypes } from "effect/ui/html"
import { Column, type Tree, TableQuery, TableState } from "effect-table"
import type { CellOf, DataTableParts } from "effect-table/effect-ui"

export { Schema } from "effect"
export { Query, UiSchema } from "effect/ui"
export { Html } from "effect/ui/html"
export { DateField, Input, Select, Switch, Toggle, VirtualGrid, VirtualList } from "effect/ui/kit"
export { Column, Table, TableQuery, TableState } from "effect-table"
export { DataTable, GridNavigation } from "effect-table/effect-ui"
export { expect } from "vitest"
// The styled block has the same name as the headless table. A sample that
// calls `DataTable(h, …)` gets this one.
export { DataTable as BlockDataTable } from "../../registry/ui/data-table.ts"

export const Invoice = Schema.Struct({
  id: Schema.String,
  customer: Schema.String,
  status: Schema.Literals(["Draft", "Sent", "Paid"]),
  amount: Schema.Number,
  urgent: Schema.Boolean,
  issuedAt: Schema.Date
})
export type Invoice = typeof Invoice.Type

export const columns = Column.fromStruct(Invoice)

export const Message = UiSchema.TaggedEnum({
  ChangedTable: { state: TableState.TableState },
  EditedCell: { rowId: Schema.String, column: Schema.String, value: Schema.Unknown, state: TableState.TableState }
})
type Message = typeof Message.Type

export class GetInvoices extends Query.Service<GetInvoices>()("GetInvoices", {
  args: TableQuery.TableQuery.fields,
  success: TableQuery.Page(Invoice),
  error: Schema.Never,
  staleTime: "1 minute"
}) {}

// Values a sample reads. They are only declared: the samples are compiled, never run.
export declare const invoices: ReadonlyArray<Invoice>
export declare const rows: ReadonlyArray<Invoice>
export declare const customers: ReadonlyArray<Invoice>
export declare const invoicesOf: ReadonlyMap<string, ReadonlyArray<Invoice>>
export declare const saved: string
export declare const state: TableState.TableState
export declare const model: { readonly table: TableState.TableState; readonly rows: ReadonlyArray<Invoice> }
export declare const query: TableQuery.TableQuery
export declare const page: TableQuery.Page<Invoice> | undefined
export declare const onChange: (state: TableState.TableState) => Message

// Inside a view.
export declare const h: HtmlTypes.H<Message>
export declare const table: DataTableParts<Invoice, Message>
export declare const row: Invoice
export declare const column: (typeof columns)[number]
export declare const cell: CellOf<Invoice>
export declare const entry: Tree.Entry<Invoice>
// A `view` a sample passes on without writing it out. It fits any view's type.
export declare const view: <Parts>(parts: Parts) => never
