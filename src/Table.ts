/**
 * The table as a whole: the rows to draw for a state, and the changes to the
 * state that touch more than one part of it.
 *
 * `rowModel` runs the steps in the one order that is right: filter, then
 * sort, then cut to a page. Sorting before filtering would sort rows that are
 * about to be thrown away, and paging before either would filter and sort a
 * single page.
 *
 * `toggleSort`, `setFilter`, `clearFilter` and `setSearch` change what the
 * rows are or the order they are in, so they also go back to the first page:
 * the page the reader was on no longer holds the rows they were looking at.
 * Changes that touch one part of the state only, such as going to the next
 * page or selecting a row, need no function here: use `Pagination` and
 * `Selection`, and put the result back in the state.
 */
import type { Column } from "./Column.ts"
import * as Filtering from "./Filtering.ts"
import * as Pagination from "./Pagination.ts"
import * as Sorting from "./Sorting.ts"
import type { Filter, TableState } from "./TableState.ts"

/**
 * The rows a table shows for a state.
 *
 * - `visible`: the rows of the current page, filtered and sorted. Draw these.
 * - `matching`: every row that passes the filters and the search, sorted,
 *   across all pages. For "select all 240 results" or an export.
 * - `page`: the current page, for a pager. Its `rowCount` is the number of
 *   matching rows.
 * - `total`: how many rows were given, before filtering. For "240 of 5,000".
 */
export interface RowModel<Row> {
  readonly visible: ReadonlyArray<Row>
  readonly matching: ReadonlyArray<Row>
  readonly page: Pagination.PageInfo
  readonly total: number
}

/**
 * Works out the rows to show: filters, then sorts, then cuts to the page.
 * Doesn't change `rows`.
 */
export const rowModel = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly state: TableState
}): RowModel<Row> => {
  const { columns, rows, state } = options
  const filtered = Filtering.filter({ rows, columns, filters: state.filters, search: state.search })
  const matching = Sorting.sort({ rows: filtered, columns, sorting: state.sorting })
  return {
    visible: Pagination.paginate({ rows: matching, pagination: state.pagination }),
    matching,
    page: Pagination.info({ pagination: state.pagination, rowCount: matching.length }),
    total: rows.length
  }
}

/**
 * Makes a `rowModel` that remembers its last answer, for a table that is
 * drawn again more often than its rows change. Make one for each table,
 * outside the view, and call it in place of `rowModel`.
 *
 * It filters again only when `rows`, `columns`, `state.filters` or
 * `state.search` is a different value from last time, and sorts again only
 * then or when `state.sorting` is. So paging and selecting cost nothing but
 * the cut to the page, however many rows there are.
 *
 * "A different value" is by identity, not by content: pass the same arrays
 * while nothing changed, as the functions of this module do when they make
 * the next state. An array built anew on each draw, such as `columns`
 * defined inside a view, defeats it.
 */
export const makeRowModel = <Row>(): (options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly state: TableState
}) => RowModel<Row> => {
  const filter = remember(Filtering.filter<Row>)
  const sort = remember(Sorting.sort<Row>)
  return ({ columns, rows, state }) => {
    const filtered = filter({ rows, columns, filters: state.filters, search: state.search })
    const matching = sort({ rows: filtered, columns, sorting: state.sorting })
    return {
      visible: Pagination.paginate({ rows: matching, pagination: state.pagination }),
      matching,
      page: Pagination.info({ pagination: state.pagination, rowCount: matching.length }),
      total: rows.length
    }
  }
}

// Calls `compute` again only when a field of the options isn't the value it
// was on the last call.
const remember = <Options extends Readonly<Record<string, unknown>>, Result>(compute: (options: Options) => Result) => {
  let last: { readonly options: Options; readonly result: Result } | undefined
  return (options: Options): Result => {
    const previous = last
    if (previous !== undefined && same(previous.options, options)) return previous.result
    const result = compute(options)
    last = { options, result }
    return result
  }
}

const same = (a: Readonly<Record<string, unknown>>, b: Readonly<Record<string, unknown>>): boolean => {
  const keys = Object.keys(b)
  return Object.keys(a).length === keys.length && keys.every((key) => Object.is(a[key], b[key]))
}

/**
 * The state after a column's header is pressed, on the first page. See
 * `Sorting.toggle` for how the sort changes and what `multi` does.
 */
export const toggleSort = (options: {
  readonly state: TableState
  readonly column: string
  readonly multi?: boolean
}): TableState =>
  firstPage({
    ...options.state,
    sorting: Sorting.toggle({
      sorting: options.state.sorting,
      column: options.column,
      ...(options.multi === undefined ? {} : { multi: options.multi })
    })
  })

/**
 * The state after a filter is set, on the first page. The filter replaces
 * the one already on its column.
 */
export const setFilter = (options: {
  readonly state: TableState
  readonly filter: Filter
}): TableState =>
  firstPage({
    ...options.state,
    filters: Filtering.set({ filters: options.state.filters, filter: options.filter })
  })

/**
 * The state after a column's filter is removed, on the first page.
 */
export const clearFilter = (options: {
  readonly state: TableState
  readonly column: string
}): TableState =>
  firstPage({
    ...options.state,
    filters: Filtering.clear({ filters: options.state.filters, column: options.column })
  })

/**
 * The state after the search text changes, on the first page.
 */
export const setSearch = (options: {
  readonly state: TableState
  readonly search: string
}): TableState => firstPage({ ...options.state, search: options.search })

const firstPage = (state: TableState): TableState => ({
  ...state,
  pagination: { ...state.pagination, pageIndex: 0 }
})
