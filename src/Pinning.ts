/**
 * Columns kept at the left or the right edge while the rest scroll.
 *
 * The state keeps the ids pinned to each side. Pinned columns are drawn
 * first (left) or last (right), each group in the table's column order.
 */
import type { Column } from "./Column.ts"
import * as Sizing from "./Sizing.ts"

export type Side = "left" | "right"

export interface Pinned {
  readonly left: ReadonlyArray<string>
  readonly right: ReadonlyArray<string>
}

/** The side a column is pinned to, or `undefined`. A column that isn't `pinnable` never is. */
export const sideOf = (options: {
  readonly pinned: Pinned
  readonly column: Pick<Column<never>, "id" | "pinnable">
}): Side | undefined =>
  !options.column.pinnable
    ? undefined
    : options.pinned.left.includes(options.column.id)
    ? "left"
    : options.pinned.right.includes(options.column.id)
    ? "right"
    : undefined

/** The columns as drawn: the ones pinned left, the rest, the ones pinned right. */
export const arrange = <Row>(options: {
  readonly columns: ReadonlyArray<Column<Row>>
  readonly pinned: Pinned
}): ReadonlyArray<Column<Row>> => {
  const on = (side: Side | undefined) =>
    options.columns.filter((column) => sideOf({ pinned: options.pinned, column }) === side)
  return [...on("left"), ...on(undefined), ...on("right")]
}

/** The pinned ids after a column is pinned to `side`, or unpinned when `side` is left out. */
export const pin = (options: {
  readonly pinned: Pinned
  readonly column: string
  readonly side?: Side | undefined
}): Pinned => {
  const without = (ids: ReadonlyArray<string>) => ids.filter((id) => id !== options.column)
  const left = without(options.pinned.left)
  const right = without(options.pinned.right)
  return {
    left: options.side === "left" ? [...left, options.column] : left,
    right: options.side === "right" ? [...right, options.column] : right
  }
}

/**
 * Where a pinned column sticks: its side, how far from that edge in pixels
 * (the widths of the pinned columns between it and the edge), and whether
 * it is the one next to the scrolling columns, where a divider goes.
 * `undefined` for a column that isn't pinned. `columns` is the drawn
 * columns, as `arrange` gives them.
 */
export const placeOf = <Row>(options: {
  readonly columns: ReadonlyArray<Column<Row>>
  readonly pinned: Pinned
  readonly sizes: Readonly<Record<string, number>>
  readonly column: string
}): { readonly side: Side; readonly offset: number; readonly edge: boolean } | undefined => {
  const { columns, pinned, sizes } = options
  const index = columns.findIndex((column) => column.id === options.column)
  const column = columns[index]
  const side = column === undefined ? undefined : sideOf({ pinned, column })
  if (side === undefined) return undefined
  const between = (side === "left" ? columns.slice(0, index) : columns.slice(index + 1))
    .filter((other) => sideOf({ pinned, column: other }) === side)
  const next = columns[side === "left" ? index + 1 : index - 1]
  return {
    side,
    offset: Sizing.total({ sizes, columns: between }),
    edge: next === undefined || sideOf({ pinned, column: next }) !== side
  }
}
