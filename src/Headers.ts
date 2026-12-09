/**
 * A second header row above the columns, where one heading spans the
 * columns that belong together, such as "Billing" over Amount and Issued.
 *
 * A column says which heading it sits under with its `group` option. The
 * headings are worked out from the columns as drawn, so they follow hiding,
 * reordering and pinning: a heading spans the columns of its group that are
 * next to each other, and shows again where the group is split.
 */
import type { Column } from "./Column.ts"

/**
 * One cell of the row of headings.
 *
 * - `id`: tells the cells apart, for a key.
 * - `header`: the heading's text, or `undefined` for the gap above columns
 *   with no group. Draw an empty cell there.
 * - `columns`: the columns below the cell, and `span` how many they are.
 */
export interface HeaderGroup<Row> {
  readonly id: string
  readonly header: string | undefined
  readonly columns: ReadonlyArray<Column<Row>>
  readonly span: number
}

/**
 * The cells of the row of headings for the columns as drawn, left to right.
 * Empty when no column has a group, so a table without headings draws one
 * header row as before.
 */
export const groups = <Row>(columns: ReadonlyArray<Column<Row>>): ReadonlyArray<HeaderGroup<Row>> => {
  if (columns.every((column) => column.group === undefined)) return []
  const runs = columns.reduce<ReadonlyArray<ReadonlyArray<Column<Row>>>>((found, column) => {
    const last = found.at(-1)
    // Columns with no group each get a gap of their own, so the gaps line up with them.
    return last !== undefined && column.group !== undefined && last[0]?.group === column.group
      ? [...found.slice(0, -1), [...last, column]]
      : [...found, [column]]
  }, [])
  return runs.map((run) => ({
    id: `${run[0]?.group ?? ""}@${run[0]?.id ?? ""}`,
    header: run[0]?.group,
    columns: run,
    span: run.length
  }))
}
