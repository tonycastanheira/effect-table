/**
 * A table whose rows live on a server.
 *
 * The browser holds one page. It sends a `TableQuery`, the part of the
 * state that decides which rows a page holds, and gets a `Page` back: the
 * rows and how many match. Both are Schemas, so they go over HTTP as they
 * are, as the payload and the result of an endpoint or the args and the
 * success of an Effect UI `Query`.
 *
 * On the server, answer the query from your database. `run` answers it from
 * an array with the table's own filtering and sorting, for a small data set,
 * a test or a demo. In the browser, draw the page with `rowModel`, which
 * shows the rows as given.
 */
import { Schema } from "effect"
import type { Column } from "./Column.ts"
import * as PaginationModule from "./Pagination.ts"
import * as Table from "./Table.ts"
import { Filter, initial, Pagination, Sort } from "./TableState.ts"
import type { TableState } from "./TableState.ts"

/**
 * What a server needs to know to answer with a page: the sorting, the
 * filters, the search and the page. The rest of the state, such as the
 * selection and the columns' widths, stays in the browser.
 */
export const TableQuery = Schema.Struct({
  sorting: Schema.Array(Sort),
  filters: Schema.Array(Filter),
  search: Schema.String,
  pagination: Pagination
})

export type TableQuery = typeof TableQuery.Type

/** The query for a state. Send it whenever it changes. */
export const fromState = (state: TableState): TableQuery => ({
  sorting: state.sorting,
  filters: state.filters,
  search: state.search,
  pagination: state.pagination
})

/**
 * The Schema of a server's answer, for rows of the given Schema.
 *
 * - `rows`: the rows of the page asked for, filtered and sorted.
 * - `rowCount`: how many rows match, across all pages.
 * - `total`: how many rows there are before filtering.
 */
export const Page = <Row extends Schema.Top>(row: Row) =>
  Schema.Struct({ rows: Schema.Array(row), rowCount: Schema.Number, total: Schema.Number })

export interface Page<Row> {
  readonly rows: ReadonlyArray<Row>
  readonly rowCount: number
  readonly total: number
}

/** Answers a query from an array, with the table's own filtering, sorting and paging. */
export const run = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly query: TableQuery
}): Page<Row> => {
  const model = Table.rowModel({ rows: options.rows, columns: options.columns, state: { ...initial, ...options.query } })
  return { rows: model.visible, rowCount: model.page.rowCount, total: model.total }
}

/**
 * A row model for `DataTable` that shows a server's page as it is: nothing
 * is filtered, sorted or cut here. Pass the page's rows as `rows`. Leave
 * `page` out while the first one loads.
 */
export const rowModel = <Row>(page?: Pick<Page<Row>, "rowCount" | "total">) =>
(options: {
  readonly rows: ReadonlyArray<Row>
  readonly state: TableState
}): Table.RowModel<Row> => ({
  visible: options.rows,
  matching: options.rows,
  page: PaginationModule.info({ pagination: options.state.pagination, rowCount: page?.rowCount ?? 0 }),
  total: page?.total ?? 0
})
