/**
 * Pagination: cutting the rows down to one page, describing that page, and
 * moving between pages.
 *
 * All are pure functions. Every one of them takes the number of rows, so a
 * page index left over from before a filter shrank the table is brought back
 * to the last page instead of showing nothing.
 */
import type { Pagination } from "./TableState.ts"

/**
 * What a pager shows about the current page.
 *
 * - `pageIndex`: the page shown, from 0, never past the last page.
 * - `pageCount`: how many pages there are. At least 1, so an empty table has
 *   one empty page.
 * - `from`, `to`: the positions of the first and last row on the page,
 *   counted from 1, as in "11 to 20 of 95". Both are 0 for an empty table.
 * - `rowCount`: how many rows there are across all pages.
 * - `hasPrevious`, `hasNext`: whether there is a page to go to on each side.
 */
export interface PageInfo {
  readonly pageIndex: number
  readonly pageCount: number
  readonly from: number
  readonly to: number
  readonly rowCount: number
  readonly hasPrevious: boolean
  readonly hasNext: boolean
}

/**
 * Describes the current page of a table of `rowCount` rows.
 */
export const info = (options: {
  readonly pagination: Pagination
  readonly rowCount: number
}): PageInfo => {
  const { pagination, rowCount } = options
  const pageCount = Math.max(1, Math.ceil(rowCount / pagination.pageSize))
  const pageIndex = Math.min(pagination.pageIndex, pageCount - 1)
  const start = pageIndex * pagination.pageSize
  return {
    pageIndex,
    pageCount,
    from: rowCount === 0 ? 0 : start + 1,
    to: Math.min(start + pagination.pageSize, rowCount),
    rowCount,
    hasPrevious: pageIndex > 0,
    hasNext: pageIndex < pageCount - 1
  }
}

/**
 * Returns the rows of the current page, without changing `rows`.
 */
export const paginate = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly pagination: Pagination
}): ReadonlyArray<Row> => {
  const { from, to } = info({ pagination: options.pagination, rowCount: options.rows.length })
  return options.rows.slice(Math.max(0, from - 1), to)
}

/**
 * The pagination after going to a page. A `pageIndex` before the first page
 * or past the last is brought back to the nearest one.
 */
export const goTo = (options: {
  readonly pagination: Pagination
  readonly rowCount: number
  readonly pageIndex: number
}): Pagination => {
  const { pageCount } = info(options)
  return {
    pageIndex: Math.min(Math.max(0, Math.trunc(options.pageIndex)), pageCount - 1),
    pageSize: options.pagination.pageSize
  }
}

/**
 * The pagination after going to the next page. Stays on the last page.
 */
export const next = (options: {
  readonly pagination: Pagination
  readonly rowCount: number
}): Pagination => goTo({ ...options, pageIndex: info(options).pageIndex + 1 })

/**
 * The pagination after going to the previous page. Stays on the first page.
 */
export const previous = (options: {
  readonly pagination: Pagination
  readonly rowCount: number
}): Pagination => goTo({ ...options, pageIndex: info(options).pageIndex - 1 })

/**
 * The pagination after changing how many rows a page holds. The row that was
 * first on the page stays on the page shown, so the reader keeps their place.
 * A `pageSize` below 1 becomes 1.
 */
export const setPageSize = (options: {
  readonly pagination: Pagination
  readonly rowCount: number
  readonly pageSize: number
}): Pagination => {
  const pageSize = Math.max(1, Math.trunc(options.pageSize))
  const first = Math.max(0, info(options).from - 1)
  return { pageIndex: Math.floor(first / pageSize), pageSize }
}
