/**
 * Filtering: keeping the rows the table state asks for, and changing the
 * filters in that state.
 *
 * `filter` takes rows and returns the ones that pass. `set`, `clear` and `of`
 * work on the list of filters. All are pure functions.
 *
 * Each filter suits certain kinds of column:
 *
 * | Filter        | Column kinds     | Keeps a row when its value            |
 * | :------------ | :--------------- | :------------------------------------ |
 * | `Text`        | `string`, `enum` | contains the text, ignoring case      |
 * | `NumberRange` | `number`         | is from `min` to `max`                |
 * | `DateRange`   | `date`           | is from `from` to `to`                |
 * | `OneOf`       | `enum`, `string` | is one of `values`                    |
 * | `Boolean`     | `boolean`        | is `value`                            |
 *
 * A filter that asks for nothing, such as a `Text` with empty text or a
 * range with no bounds, keeps every row. Otherwise a row with no value in
 * the column, `null` or `undefined`, is left out.
 *
 * A column with its own `test` uses that instead, for every filter set on
 * it. A column that isn't `filterable` is never filtered.
 */
import type { Column } from "./Column.ts"
import type { Filter } from "./TableState.ts"

/**
 * Returns the rows that pass every filter and the search, in the order they
 * came, without changing `rows`.
 *
 * A filter naming a column that isn't in `columns` or isn't filterable, or
 * one that doesn't suit the column's kind, is skipped. `search` looks in every `string` and `enum`
 * column, and a row passes when any of them contains it, ignoring case.
 */
export const filter = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly filters: ReadonlyArray<Filter>
  readonly search?: string
}): ReadonlyArray<Row> => {
  const tests = options.filters.flatMap((entry) => {
    const column = options.columns.find((column) => column.id === entry.column)
    if (column === undefined || !column.filterable) return []
    const own = column.test
    if (own !== undefined) return [(row: Row) => own({ row, filter: entry })]
    const test = testOf({ filter: entry, column })
    return test === undefined ? [] : [(row: Row) => test(column.value(row))]
  })
  const search = (options.search ?? "").toLowerCase()
  const searched = options.columns.filter((column) => column.kind === "string" || column.kind === "enum")
  if (tests.length === 0 && search === "") return options.rows
  return options.rows.filter((row) =>
    tests.every((test) => test(row)) &&
    (search === "" || searched.some((column) => contains(column.value(row), search)))
  )
}

/**
 * The filters after one is set: it replaces the filter already on its
 * column, or is added last.
 */
export const set = (options: {
  readonly filters: ReadonlyArray<Filter>
  readonly filter: Filter
}): ReadonlyArray<Filter> =>
  options.filters.some((entry) => entry.column === options.filter.column)
    ? options.filters.map((entry) => entry.column === options.filter.column ? options.filter : entry)
    : [...options.filters, options.filter]

/**
 * The filters without the one on a column.
 */
export const clear = (options: {
  readonly filters: ReadonlyArray<Filter>
  readonly column: string
}): ReadonlyArray<Filter> => options.filters.filter((entry) => entry.column !== options.column)

/**
 * The filter on a column, or `undefined` when it has none. A filter control
 * reads it to show its current value.
 */
export const of = (options: {
  readonly filters: ReadonlyArray<Filter>
  readonly column: string
}): Filter | undefined => options.filters.find((entry) => entry.column === options.column)

// `needle` is already lower case.
const contains = (value: unknown, needle: string): boolean =>
  typeof value === "string" && value.toLowerCase().includes(needle)

const within = (options: {
  readonly value: number
  readonly min: number | undefined
  readonly max: number | undefined
}): boolean =>
  (options.min === undefined || options.value >= options.min) &&
  (options.max === undefined || options.value <= options.max)

// The test a filter applies to a column's value, or `undefined` when the
// filter asks for nothing or doesn't suit the column's kind.
const testOf = <Row>(options: {
  readonly filter: Filter
  readonly column: Column<Row>
}): ((value: unknown) => boolean) | undefined => {
  const { column, filter } = options
  const { kind } = column
  switch (filter._tag) {
    case "Text": {
      const needle = filter.contains.toLowerCase()
      return needle === "" || (kind !== "string" && kind !== "enum")
        ? undefined
        : (value) => contains(value, needle)
    }
    case "NumberRange": {
      const { max, min } = filter
      return (min === undefined && max === undefined) || kind !== "number"
        ? undefined
        : (value) => typeof value === "number" && within({ value, min, max })
    }
    case "DateRange": {
      const { from, to } = filter
      return (from === undefined && to === undefined) || kind !== "date"
        ? undefined
        : (value) => value instanceof Date && within({ value: value.getTime(), min: from, max: to })
    }
    case "OneOf":
      return filter.values.length === 0 || (kind !== "string" && kind !== "enum")
        ? undefined
        : (value) => typeof value === "string" && filter.values.includes(value)
    case "Boolean":
      return kind !== "boolean" ? undefined : (value) => value === filter.value
  }
}
