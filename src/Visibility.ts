/**
 * Which columns a table shows.
 *
 * The state keeps the ids of the hidden columns, so a column added later is
 * shown until someone hides it. A column that isn't `hideable` is always
 * shown, whatever the state says.
 *
 * Hiding a column only stops it being drawn. Its sort and its filter still
 * apply, and the search still looks in it.
 */
import type { Column } from "./Column.ts"

/**
 * Whether a column is shown.
 */
export const isVisible = <Row>(options: {
  readonly hidden: ReadonlyArray<string>
  readonly column: Column<Row>
}): boolean => !options.column.hideable || !options.hidden.includes(options.column.id)

/**
 * The columns to draw, in the order of `columns`.
 */
export const visible = <Row>(options: {
  readonly columns: ReadonlyArray<Column<Row>>
  readonly hidden: ReadonlyArray<string>
}): ReadonlyArray<Column<Row>> =>
  options.columns.filter((column) => isVisible({ hidden: options.hidden, column }))

/**
 * The hidden columns after one is shown or hidden.
 */
export const set = (options: {
  readonly hidden: ReadonlyArray<string>
  readonly column: string
  readonly visible: boolean
}): ReadonlyArray<string> =>
  options.visible
    ? options.hidden.filter((id) => id !== options.column)
    : options.hidden.includes(options.column)
    ? options.hidden
    : [...options.hidden, options.column]

/**
 * The hidden columns after one is switched: hidden when shown, shown when
 * hidden.
 */
export const toggle = (options: {
  readonly hidden: ReadonlyArray<string>
  readonly column: string
}): ReadonlyArray<string> =>
  set({ ...options, visible: options.hidden.includes(options.column) })
