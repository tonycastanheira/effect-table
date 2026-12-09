import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Checkbox, CheckboxGroup } from "effect/ui/kit"
import { type Column, type TableState } from "effect-table"
import { DataTable as HeadlessDataTable } from "effect-table/effect-ui"
import { CheckboxIndicator, CheckboxRoot } from "#ui/checkbox"
import { Input } from "#ui/input"
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from "#ui/pagination"
import { Table, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow, TableSortButton } from "#ui/table"
import { cn } from "#lib/cn"

const ariaSort = { asc: "ascending", desc: "descending" } as const

/** The words the table shows and reads out. Pass your own to translate or to name your rows. */
export interface DataTableLabels<Row> {
  readonly search: string
  readonly searchPlaceholder: string
  readonly empty: string
  readonly previous: string
  readonly next: string
  /** The name of the pager, a landmark. */
  readonly pagination: string
  readonly selectPage: string
  readonly selectRow: (row: Row) => string
  /** The line under the table, such as "1 to 10 of 500". */
  readonly range: (page: { readonly from: number; readonly to: number; readonly rowCount: number }) => string
  readonly page: (page: { readonly pageIndex: number; readonly pageCount: number }) => string
  readonly selected: (count: number) => string
}

const defaultLabels: DataTableLabels<unknown> = {
  search: "Search",
  searchPlaceholder: "Search",
  empty: "No rows match.",
  previous: "Previous",
  next: "Next",
  pagination: "Pages",
  selectPage: "Select all rows on this page",
  selectRow: () => "Select row",
  range: ({ from, rowCount, to }) => (rowCount === 0 ? "0 rows" : `${from} to ${to} of ${rowCount}`),
  page: ({ pageCount, pageIndex }) => `Page ${pageIndex + 1} of ${pageCount}`,
  selected: (count) => `${count} selected`
}

const textOf = (value: unknown): string =>
  value === undefined || value === null ? "" : value instanceof Date ? value.toLocaleDateString() : String(value)

/**
 * A data table with a look: a search field, headers that sort, rows, and a
 * pager, with checkboxes to select rows when `selectable` is set. It is
 * effectcn's `Table`, `Checkbox`, `Input` and `Pagination` on effect-table's
 * headless `DataTable`, which works out the rows and adds the behaviour.
 *
 * Keep `state` in your model, start it from `TableState.initial`, and store
 * what `onChange` sends. `caption` names the table for a screen reader.
 * `cell` draws a cell; without it a cell shows its value as text.
 * `selectable` needs `rowId`. This file is yours: change the markup here
 * when you need a column menu, filters or anything else the headless table
 * offers.
 *
 * ```ts
 * DataTable(h, {
 *   rows: invoices,
 *   columns: Column.fromStruct(Invoice),
 *   state: model.table,
 *   onChange: (state) => Message.ChangedTable({ state }),
 *   caption: "Invoices"
 * })
 * ```
 */
export const DataTable = <Row, Msg>(
  h: Html.H<Msg>,
  options: {
    readonly rows: ReadonlyArray<Row>
    readonly columns: ReadonlyArray<Column.Column<Row>>
    readonly state: TableState.TableState
    readonly onChange: (state: TableState.TableState) => Msg
    readonly caption: string
    readonly rowId?: (row: Row) => string
    readonly selectable?: boolean
    readonly search?: boolean
    readonly cell?: (cell: { readonly row: Row; readonly column: Column.Column<Row> }) => View.Children<Msg, never>[number]
    readonly labels?: Partial<DataTableLabels<Row>>
    readonly class?: string
  }
) => {
  const labels: DataTableLabels<Row> = { ...defaultLabels, ...options.labels }
  const { rowId } = options
  const selectable = options.selectable === true && rowId !== undefined
  return HeadlessDataTable({
    rows: options.rows,
    columns: options.columns,
    state: options.state,
    onChange: options.onChange,
    ...(rowId === undefined ? {} : { rowId }),
    view: (table) => {
      const width = table.columns.length + (selectable ? 1 : 0)
      const grid = (selectAll: View.Children<Msg, never>[number], selectRow: (row: Row) => View.Children<Msg, never>[number]) =>
        Table(h).children(
          h.caption.class("sr-only").children(options.caption),
          TableHeader(h).children(
            TableRow(h).children(
              selectable && TableHead(h, { class: "w-10" }).children(selectAll),
              table.columns.map((column) => {
                const direction = table.sortOf(column.id)
                const head = table.columnHeader({
                  element: TableHead(h, { class: column.kind === "number" ? "text-right" : undefined }).key(column.id),
                  column: column.id
                })
                return column.sortable
                  ? head.children(
                    table.sortButton({
                      element: TableSortButton(h, { direction: direction === undefined ? "none" : ariaSort[direction] }),
                      column: column.id
                    }).children(column.header)
                  )
                  : head.children(column.header)
              })
            )
          ),
          TableBody(h).children(
            table.visible.map((row, index) =>
              table.row({ element: TableRow(h).key(rowId?.(row) ?? String(index)), row }).children(
                selectable && TableCell(h).children(selectRow(row)),
                table.columns.map((column) =>
                  TableCell(h, { class: column.kind === "number" ? "text-right tabular-nums" : undefined })
                    .key(column.id)
                    .children(options.cell?.({ row, column }) ?? textOf(column.value(row)))
                )
              )
            ),
            table.visible.length === 0 &&
              TableRow(h).children(
                TableCell(h, { class: "h-24 text-center text-muted-foreground" }).attr("colspan", String(width))
                  .children(labels.empty)
              )
          )
        )
      return h.div.class(cn("flex flex-col gap-3", options.class)).children(
        options.search !== false &&
          Input(h, table.search()).class("max-w-sm").attrs({
            type: "search",
            "aria-label": labels.search,
            placeholder: labels.searchPlaceholder
          }),
        selectable
          // The kit's CheckboxGroup runs the checkboxes: one for the page, one for each row.
          ? CheckboxGroup(h, {
            key: "rows",
            ...table.checkboxGroup(),
            view: (group) =>
              group.root(TableContainer(h, { class: "rounded-md border" })).children(
                grid(
                  Checkbox(h, {
                    key: "all",
                    props: { parent: true },
                    view: (checkbox) =>
                      CheckboxRoot(h, checkbox).attr("aria-label", labels.selectPage).children(
                        CheckboxIndicator(h, checkbox)
                      )
                  }),
                  (row) =>
                    Checkbox(h, {
                      key: rowId(row),
                      props: { value: rowId(row) },
                      view: (checkbox) =>
                        CheckboxRoot(h, checkbox).attr("aria-label", labels.selectRow(row)).children(
                          CheckboxIndicator(h, checkbox)
                        )
                    })
                )
              )
          })
          : TableContainer(h, { class: "rounded-md border" }).children(grid(false, () => false)),
        h.div.class("flex flex-wrap items-center gap-3").children(
          // A live region: a screen reader hears the count after each change.
          h.p.attr("role", "status").class("text-[13px] text-muted-foreground").children(
            labels.range(table.page),
            selectable && options.state.selection.length > 0 && `, ${labels.selected(options.state.selection.length)}`
          ),
          Pagination(h, { label: labels.pagination, class: "ml-auto" }).children(
            PaginationContent(h).children(
              PaginationItem(h).children(
                table.previousPage({ element: PaginationPrevious(h, { variant: "outline", size: "sm" }) })
                  .children(labels.previous)
              ),
              PaginationItem(h, { class: "px-1 text-[13px] tabular-nums text-muted-foreground" }).children(
                labels.page(table.page)
              ),
              PaginationItem(h).children(
                table.nextPage({ element: PaginationNext(h, { variant: "outline", size: "sm" }) }).children(labels.next)
              )
            )
          )
        )
      )
    }
  })
}
