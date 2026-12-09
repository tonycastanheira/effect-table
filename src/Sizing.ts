/**
 * How wide a table's columns are, in pixels.
 *
 * Every column has a size: the one the state keeps for it, or else the
 * column's own `size`. Each is held between the column's `minSize` and
 * `maxSize`. The state keeps only the columns that were resized.
 */
import type { Column } from "./Column.ts"

type Sized = Pick<Column<never>, "id" | "size" | "minSize" | "maxSize">

/** A size held between the column's `minSize` and `maxSize`, as a whole number. */
export const clamp = (options: { readonly column: Sized; readonly size: number }): number =>
  Math.min(options.column.maxSize, Math.max(options.column.minSize, Math.round(options.size)))

/** The column's size: the state's when it has one, the column's own otherwise. */
export const sizeOf = (options: {
  readonly sizes: Readonly<Record<string, number>>
  readonly column: Sized
}): number => clamp({ column: options.column, size: options.sizes[options.column.id] ?? options.column.size })

/** The sizes of `columns` added up, for the width of the whole table. */
export const total = (options: {
  readonly sizes: Readonly<Record<string, number>>
  readonly columns: ReadonlyArray<Sized>
}): number => options.columns.reduce((sum, column) => sum + sizeOf({ sizes: options.sizes, column }), 0)

/** The sizes after one column is given a size, held within its limits. */
export const set = (options: {
  readonly sizes: Readonly<Record<string, number>>
  readonly column: Sized
  readonly size: number
}): Readonly<Record<string, number>> => ({ ...options.sizes, [options.column.id]: clamp(options) })

/** The sizes after one column goes back to its own size. */
export const reset = (options: {
  readonly sizes: Readonly<Record<string, number>>
  readonly column: string
}): Readonly<Record<string, number>> =>
  Object.fromEntries(Object.entries(options.sizes).filter(([id]) => id !== options.column))
