/**
 * What a column's filter could pick from: the values the column holds with
 * how many rows have each, and the smallest and largest value.
 *
 * A facet is counted over the rows that pass every filter but the column's
 * own, and the search. So a count says how many rows that choice would add
 * to what is shown, and ticking one option doesn't empty the others.
 */
import type { Column } from "./Column.ts"
import * as Filtering from "./Filtering.ts"
import type { Filter } from "./TableState.ts"

/** The rows a column's facet is counted over: every filter applies but the column's own. */
export const rowsFor = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly filters: ReadonlyArray<Filter>
  readonly search: string
  readonly column: string
}): ReadonlyArray<Row> =>
  Filtering.filter({
    rows: options.rows,
    columns: options.columns,
    filters: options.filters.filter((filter) => filter.column !== options.column),
    search: options.search
  })

/**
 * How many rows hold each value of a column. A column with `options` lists
 * each of them in that order, with 0 for one no row holds. Any other column
 * lists the values its rows hold as text, the most common first. Rows with
 * no value aren't counted.
 */
export const counts = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly column: Column<Row>
}): ReadonlyArray<{ readonly value: string; readonly count: number }> => {
  const { column, rows } = options
  const found = rows.reduce((map, row) => {
    const value = column.value(row)
    return value === null || value === undefined ? map : map.set(String(value), (map.get(String(value)) ?? 0) + 1)
  }, new Map<string, number>())
  return column.options.length > 0
    ? column.options.map((value) => ({ value, count: found.get(value) ?? 0 }))
    : [...found].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count)
}

/**
 * The smallest and the largest value of a number or date column, a date as
 * its time in milliseconds, which is what a date filter keeps. `undefined`
 * for any other column, or when no row has a value.
 */
export const range = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly column: Column<Row>
}): { readonly min: number; readonly max: number } | undefined =>
  options.rows.reduce<{ readonly min: number; readonly max: number } | undefined>((found, row) => {
    const value = options.column.value(row)
    const number = typeof value === "number" ? value : value instanceof Date ? value.getTime() : undefined
    return number === undefined || Number.isNaN(number)
      ? found
      : found === undefined
      ? { min: number, max: number }
      : { min: Math.min(found.min, number), max: Math.max(found.max, number) }
  }, undefined)
