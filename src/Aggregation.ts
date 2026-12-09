/**
 * One value that stands for a column across many rows, such as the sum of
 * a group's amounts, for a group's heading or a table's footer.
 *
 * A column says how it is aggregated with its `aggregate` option: one of the
 * names below, or a function of the rows. A number column is summed unless
 * told otherwise, and any other column has no aggregate.
 */
import type { Column } from "./Column.ts"

/**
 * The built-in ways to aggregate.
 *
 * - `sum`, `mean`, `min`, `max`: over the column's numbers. A date counts
 *   as its time in milliseconds. Rows with no number are left out.
 * - `count`: how many rows have a value.
 * - `unique`: how many different values the rows have.
 */
export type Aggregate = "sum" | "mean" | "min" | "max" | "count" | "unique"

const numbers = <Row>(rows: ReadonlyArray<Row>, column: Column<Row>): ReadonlyArray<number> =>
  rows.flatMap((row) => {
    const value = column.value(row)
    const number = typeof value === "number" ? value : value instanceof Date ? value.getTime() : Number.NaN
    return Number.isNaN(number) ? [] : [number]
  })

const present = <Row>(rows: ReadonlyArray<Row>, column: Column<Row>): ReadonlyArray<unknown> =>
  rows.map((row) => column.value(row)).filter((value) => value !== null && value !== undefined)

const sum = (values: ReadonlyArray<number>): number => values.reduce((total, value) => total + value, 0)

/**
 * A column's aggregate over `rows`, by `how` or else the column's own
 * `aggregate`. `undefined` when the column has none, or when `mean`, `min`
 * or `max` has no number to work from.
 */
export const aggregate = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly column: Column<Row>
  readonly how?: Aggregate | undefined
}): unknown => {
  const { column, rows } = options
  const how = options.how ?? column.aggregate
  if (how === undefined) return undefined
  if (typeof how === "function") return how(rows)
  switch (how) {
    case "count":
      return present(rows, column).length
    case "unique":
      return new Set(present(rows, column).map(String)).size
    case "sum":
      return sum(numbers(rows, column))
    default: {
      const values = numbers(rows, column)
      return values.length === 0
        ? undefined
        : how === "mean"
        ? sum(values) / values.length
        : how === "min"
        ? values.reduce((least, value) => Math.min(least, value))
        : values.reduce((most, value) => Math.max(most, value))
    }
  }
}
