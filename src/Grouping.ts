/**
 * Rows gathered under a heading for each value of a column, such as
 * invoices by status. Grouping by a second column splits each group again.
 *
 * `group` builds the tree. `flatten` turns it into the list to draw: a
 * heading, then its rows or its sub-groups when it is open. Which groups
 * are open is the state's `expanded`, by group id, so a group starts closed.
 */
import type { Column } from "./Column.ts"

/**
 * One group: the rows that share a value in a column.
 *
 * - `id`: identifies the group among all groups, for the open state and a key.
 * - `column` and `value`: what the rows share. `value` is text, and `""`
 *   for rows with no value.
 * - `depth`: 0 for a group of the first grouped column, 1 for the second.
 * - `rows`: every row in the group, sub-groups included, in the order given.
 * - `groups`: the sub-groups, when another column is grouped below this one.
 */
export interface Group<Row> {
  readonly id: string
  readonly column: string
  readonly value: string
  readonly depth: number
  readonly rows: ReadonlyArray<Row>
  readonly groups: ReadonlyArray<Group<Row>>
}

/** A line of a grouped table: a group's heading, or a row at a depth. */
export type Entry<Row> =
  | { readonly _tag: "Group"; readonly group: Group<Row>; readonly open: boolean }
  | { readonly _tag: "Row"; readonly row: Row; readonly depth: number }

const groupBy = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly depth: number
  readonly parent: string
}): ReadonlyArray<Group<Row>> => {
  const [column, ...rest] = options.columns
  if (column === undefined) return []
  // A Map keeps the order values were first seen in, so groups follow the rows' order.
  const byValue = options.rows.reduce((map, row) => {
    const raw = column.value(row)
    const value = raw === null || raw === undefined ? "" : String(raw)
    const found = map.get(value)
    if (found === undefined) map.set(value, [row])
    else found.push(row)
    return map
  }, new Map<string, Array<Row>>())
  return [...byValue].map(([value, rows]) => {
    const id = `${options.parent}${column.id}:${value}`
    return {
      id,
      column: column.id,
      value,
      depth: options.depth,
      rows,
      groups: groupBy({ rows, columns: rest, depth: options.depth + 1, parent: `${id}/` })
    }
  })
}

/**
 * The groups of `rows` by the columns in `grouping`, in that order. Groups
 * come in the order their first row does, so sorted rows give sorted groups.
 * A column that isn't there or isn't `groupable` is skipped.
 */
export const group = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly grouping: ReadonlyArray<string>
}): ReadonlyArray<Group<Row>> =>
  groupBy({
    rows: options.rows,
    columns: options.grouping.flatMap((id) =>
      options.columns.filter((column) => column.id === id && column.groupable)
    ),
    depth: 0,
    parent: ""
  })

/**
 * The lines to draw for a tree of groups: each heading, followed by what is
 * in the group when its id is in `expanded`.
 */
export const flatten = <Row>(options: {
  readonly groups: ReadonlyArray<Group<Row>>
  readonly expanded: ReadonlyArray<string>
}): ReadonlyArray<Entry<Row>> =>
  options.groups.flatMap((entry): ReadonlyArray<Entry<Row>> => {
    const open = options.expanded.includes(entry.id)
    const heading: Entry<Row> = { _tag: "Group", group: entry, open }
    return !open
      ? [heading]
      : entry.groups.length > 0
      ? [heading, ...flatten({ groups: entry.groups, expanded: options.expanded })]
      : [heading, ...entry.rows.map((row): Entry<Row> => ({ _tag: "Row", row, depth: entry.depth + 1 }))]
  })

/** The grouped columns after one is added to the end or taken out. */
export const set = (options: {
  readonly grouping: ReadonlyArray<string>
  readonly column: string
  readonly grouped: boolean
}): ReadonlyArray<string> =>
  options.grouped
    ? options.grouping.includes(options.column) ? options.grouping : [...options.grouping, options.column]
    : options.grouping.filter((id) => id !== options.column)
