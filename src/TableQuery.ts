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
import * as Faceting from "./Faceting.ts"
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
 * What one column's filter could pick from, counted by the server over all
 * its rows: how many rows hold each value, and the smallest and largest
 * value of a number or date column. The same as `Faceting` gives in the
 * browser.
 */
export const Facet = Schema.Struct({
  counts: Schema.Array(Schema.Struct({ value: Schema.String, count: Schema.Number })),
  range: Schema.optionalKey(Schema.Struct({ min: Schema.Number, max: Schema.Number }))
})

export type Facet = typeof Facet.Type

/** The facets of an answer, by column id. */
export const Facets = Schema.Record(Schema.String, Facet)

export type Facets = typeof Facets.Type

/**
 * The Schema of a server's answer, for rows of the given Schema.
 *
 * - `rows`: the rows of the page asked for, filtered and sorted.
 * - `rowCount`: how many rows match, across all pages.
 * - `total`: how many rows there are before filtering.
 * - `facets`: for the columns the server chose, what their filters could
 *   pick from. Left out by a server that counts none.
 */
export const Page = <Row extends Schema.Top>(row: Row) =>
  Schema.Struct({
    rows: Schema.Array(row),
    rowCount: Schema.Number,
    total: Schema.Number,
    facets: Schema.optionalKey(Facets)
  })

export interface Page<Row> {
  readonly rows: ReadonlyArray<Row>
  readonly rowCount: number
  readonly total: number
  readonly facets?: Facets
}

/**
 * One column's facet, counted over all of `rows`: every filter of the query
 * applies but the column's own, and the search.
 */
const facetOf = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly query: TableQuery
  readonly column: Column<Row>
}): Facet => {
  const { column, columns, query } = options
  const rows = Faceting.rowsFor({ rows: options.rows, columns, filters: query.filters, search: query.search, column: column.id })
  const range = Faceting.range({ rows, column })
  return { counts: Faceting.counts({ rows, column }), ...(range === undefined ? {} : { range }) }
}

/**
 * Answers a query from an array, with the table's own filtering, sorting
 * and paging. `facets` names the columns to count facets for. A name that
 * is no column is left out.
 */
export const run = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly query: TableQuery
  readonly facets?: ReadonlyArray<string>
}): Page<Row> => {
  const { columns, query, rows } = options
  const model = Table.rowModel({ rows, columns, state: { ...initial, ...query } })
  const page = { rows: model.visible, rowCount: model.page.rowCount, total: model.total }
  return options.facets === undefined ? page : {
    ...page,
    facets: Object.fromEntries(
      columns.filter((column) => options.facets?.includes(column.id)).map((column) => [column.id, facetOf({ rows, columns, query, column })])
    )
  }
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
