/**
 * The order a table's columns are drawn in.
 *
 * The state keeps the ids of the columns that were moved, in their order. A
 * column the state doesn't list, such as one added later, comes after them
 * in the order it was defined. Empty means the order of the definition.
 */
import type { Column } from "./Column.ts"

/**
 * The columns in the order to draw them: the ones `order` lists, in that
 * order, then the rest as they were given. An id in `order` that isn't a
 * column is skipped.
 */
export const ordered = <Row>(options: {
  readonly columns: ReadonlyArray<Column<Row>>
  readonly order: ReadonlyArray<string>
}): ReadonlyArray<Column<Row>> => [
  ...options.order.flatMap((id) => options.columns.filter((column) => column.id === id)),
  ...options.columns.filter((column) => !options.order.includes(column.id))
]

/**
 * The ids after `column` is moved to where `to` is: after it when `column`
 * came before, and before it when `column` came after, so `column` ends up
 * in the place `to` had. `ids` is every column's id, in the current order.
 * A `column` or a `to` that isn't in `ids` changes nothing.
 */
export const move = (options: {
  readonly ids: ReadonlyArray<string>
  readonly column: string
  readonly to: string
}): ReadonlyArray<string> => {
  const { column, ids } = options
  const index = ids.indexOf(options.to)
  if (index === -1 || !ids.includes(column)) return ids
  const rest = ids.filter((id) => id !== column)
  return [...rest.slice(0, index), column, ...rest.slice(index)]
}
