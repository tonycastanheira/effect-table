/**
 * Rows that hold rows, such as a customer with its invoices, drawn as a
 * tree: a row's sub-rows show below it while it is open.
 *
 * Which rows are open is the state's `expanded`, by row id, so a row starts
 * closed.
 */

/**
 * A line of a tree.
 *
 * - `row`: the row to draw.
 * - `depth`: 0 for a top row, 1 for its sub-rows. For indenting.
 * - `hasSubRows`: whether the row can be opened.
 * - `open`: whether its sub-rows are showing.
 * - `position` and `size`: its place among its siblings, counted from 1, and
 *   how many siblings there are. For `aria-posinset` and `aria-setsize`.
 */
export interface Entry<Row> {
  readonly row: Row
  readonly depth: number
  readonly hasSubRows: boolean
  readonly open: boolean
  readonly position: number
  readonly size: number
}

/**
 * The lines to draw for `rows`: each row, followed by its sub-rows when its
 * id is in `expanded`, and theirs in turn. `order` puts each row's sub-rows
 * in order, such as by the table's sorting.
 *
 * When `rows` is one page of a longer list, pass `offset`, how many rows
 * come before the page, and `total`, how many there are in all, so a top
 * row's `position` and `size` count the whole list.
 */
export const flatten = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly subRows: (row: Row) => ReadonlyArray<Row> | undefined
  readonly rowId: (row: Row) => string
  readonly expanded: ReadonlyArray<string>
  readonly order?: (rows: ReadonlyArray<Row>) => ReadonlyArray<Row>
  readonly depth?: number
  readonly offset?: number
  readonly total?: number
}): ReadonlyArray<Entry<Row>> => {
  const depth = options.depth ?? 0
  const offset = options.offset ?? 0
  const size = options.total ?? options.rows.length
  return options.rows.flatMap((row, index): ReadonlyArray<Entry<Row>> => {
    const below = options.subRows(row) ?? []
    const open = below.length > 0 && options.expanded.includes(options.rowId(row))
    const line: Entry<Row> = { row, depth, hasSubRows: below.length > 0, open, position: offset + index + 1, size }
    return open
      ? [line, ...flatten({ ...options, rows: options.order?.(below) ?? below, depth: depth + 1, offset: 0, total: below.length })]
      : [line]
  })
}
