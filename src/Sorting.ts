/**
 * Sorting: putting rows in the order the table state asks for, and changing
 * that state when a header is pressed.
 *
 * Both halves are pure functions. `sort` takes rows and returns new rows.
 * `toggle` takes the sorting state and returns the next one. Neither keeps
 * anything, so the app stores the state and decides when to sort.
 *
 * How two values compare comes from the column's `kind`:
 *
 * | Kind      | Order                                             |
 * | :-------- | :------------------------------------------------ |
 * | `string`  | alphabetical, by the runtime's locale             |
 * | `number`  | numeric                                           |
 * | `boolean` | `false` before `true`                             |
 * | `date`    | earliest first                                    |
 * | `enum`    | the order of the column's `options`               |
 * | `other`   | not sorted: the rows keep their order             |
 *
 * A row with no value in the column, `null` or `undefined`, goes last in
 * both directions.
 *
 * A column with its own `compare` uses that instead, for every row. A column
 * that isn't `sortable` is never sorted.
 */
import type { Column } from "./Column.ts"
import type { Sort, SortDirection } from "./TableState.ts"

/**
 * Returns the rows in the order `sorting` asks for, without changing `rows`.
 *
 * The first entry of `sorting` decides the order. Each later entry only
 * orders rows the earlier ones left equal. Rows equal on every entry keep
 * the order they came in. An entry naming a column that isn't in `columns`,
 * or one that isn't sortable, is skipped.
 */
export const sort = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly sorting: ReadonlyArray<Sort>
}): ReadonlyArray<Row> => {
  const sorts = options.sorting.flatMap((entry) => {
    const column = options.columns.find((column) => column.id === entry.column)
    return column === undefined || !column.sortable ? [] : [{ column, direction: entry.direction }]
  })
  if (sorts.length === 0) return options.rows
  return options.rows.toSorted((a, b) =>
    sorts.reduce(
      (order, { column, direction }) => order !== 0 ? order : compare({ column, direction, a, b }),
      0
    )
  )
}

/**
 * The sorting state after a column's header is pressed.
 *
 * Each press moves the column one step: unsorted, ascending, descending,
 * unsorted again. Without `multi` the column becomes the only sorted one.
 * With `multi`, as for a press with Shift held, the other sorted columns
 * stay, and a column sorted for the first time is added last.
 */
export const toggle = (options: {
  readonly sorting: ReadonlyArray<Sort>
  readonly column: string
  readonly multi?: boolean
}): ReadonlyArray<Sort> => {
  const next = nextDirection(directionOf(options))
  if (options.multi !== true) {
    return next === undefined ? [] : [{ column: options.column, direction: next }]
  }
  if (next === undefined) return options.sorting.filter((entry) => entry.column !== options.column)
  return options.sorting.some((entry) => entry.column === options.column)
    ? options.sorting.map((entry) => entry.column === options.column ? { ...entry, direction: next } : entry)
    : [...options.sorting, { column: options.column, direction: next }]
}

/**
 * The direction a column is sorted in, or `undefined` when it isn't sorted.
 * A header reads it to set `aria-sort` and draw its arrow.
 */
export const directionOf = (options: {
  readonly sorting: ReadonlyArray<Sort>
  readonly column: string
}): SortDirection | undefined => options.sorting.find((entry) => entry.column === options.column)?.direction

const nextDirection = (direction: SortDirection | undefined): SortDirection | undefined =>
  direction === undefined ? "asc" : direction === "asc" ? "desc" : undefined

const missing = (value: unknown): value is null | undefined => value === null || value === undefined

const compare = <Row>(options: {
  readonly column: Column<Row>
  readonly direction: SortDirection
  readonly a: Row
  readonly b: Row
}): number => {
  const { column, direction } = options
  if (column.compare !== undefined) {
    const own = column.compare(options.a, options.b)
    return direction === "asc" ? own : -own
  }
  const a = column.value(options.a)
  const b = column.value(options.b)
  // Missing values go last whichever way the column is sorted, so they are
  // placed before the direction is applied.
  if (missing(a) || missing(b)) return missing(a) ? (missing(b) ? 0 : 1) : -1
  const ascending = compareAscending({ column, a, b })
  return direction === "asc" ? ascending : -ascending
}

const compareAscending = <Row>(options: {
  readonly column: Column<Row>
  readonly a: unknown
  readonly b: unknown
}): number => {
  const { a, b, column } = options
  switch (column.kind) {
    case "string":
      return typeof a === "string" && typeof b === "string" ? a.localeCompare(b) : 0
    case "number":
      return typeof a === "number" && typeof b === "number" ? a - b : 0
    case "boolean":
      return Number(a === true) - Number(b === true)
    case "date":
      return a instanceof Date && b instanceof Date ? a.getTime() - b.getTime() : 0
    case "enum":
      return column.options.indexOf(String(a)) - column.options.indexOf(String(b))
    case "other":
      return 0
  }
}
